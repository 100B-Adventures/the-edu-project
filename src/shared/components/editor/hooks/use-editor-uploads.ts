import { useCallback } from 'react';

import {
  PhotoUploadError,
  shrinkInkPhoto,
} from '@/shared/components/drawing/model/upload-ink-photo';
import {
  IMAGE_UPLOAD_CONFIG,
  UPLOAD_ERROR_MESSAGES,
} from '@/shared/components/editor/constants';
import {
  type UploadResult,
  finishUpload,
  startUpload,
} from '@/shared/components/editor/model/upload-registry';
import { useFileUpload } from '@/shared/components/editor/model/use-file-upload';
import { useImageUpload } from '@/shared/components/editor/model/use-image-upload';
import {
  checkEditorImage,
  getUploadErrorMessage,
  validateAttachmentFile,
} from '@/shared/components/editor/utils';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Editor } from '@tiptap/react';

import { applyUploads, watchUploads } from './upload-nodes';

export type UseEditorUploadsOptions = {
  onImageUpload?: (file: File) => Promise<string>;
  onFileUpload?: (
    file: File
  ) => Promise<{ url: string; name: string; size: number }>;
  onError?: (message: string) => void;
};

export type UseEditorUploadsReturn = {
  handleImageUpload: (file: File, editor: Editor | null) => Promise<void>;
  handleImageBatchUpload: (
    files: File[],
    editor: Editor | null
  ) => Promise<void>;
  handleFileUpload: (file: File, editor: Editor | null) => Promise<void>;
  handleFileBatchUpload: (
    files: File[],
    editor: Editor | null
  ) => Promise<void>;
};

type UploadInfo = { file: File; blobUrl: string; uploadId: string };

/** 5MB 를 넘는 사진은 노트 사진과 같은 방법으로 줄인 JPEG 로 바꿔 올린다. */
const fitImage = async (file: File): Promise<File> => {
  if (file.size <= IMAGE_UPLOAD_CONFIG.maxFileSize) return file;
  const { blob } = await shrinkInkPhoto(file);
  return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
    type: 'image/jpeg',
  });
};

/** 부르는 화면이 onError 를 안 주면 공통 알림으로 알린다(실패가 조용히 사라지지 않게). */
const showUploadError = (message: string) => {
  showBottomToast(message);
};

export const useEditorUploads = ({
  onImageUpload: customImageUpload,
  onFileUpload: customFileUpload,
  onError = showUploadError,
}: UseEditorUploadsOptions): UseEditorUploadsReturn => {
  // 실패는 아래 두 함수의 catch 에서만 알린다.
  const { uploadAsync: uploadImageAsync } = useImageUpload();
  const { uploadAsync: uploadFileAsync } = useFileUpload();

  const fail = useCallback(
    (error: unknown) => {
      // 줄이기 실패 문구는 그대로 보인다(어느 사진을 다시 골라야 하는지 알려 준다).
      onError(
        error instanceof PhotoUploadError
          ? error.message
          : error instanceof Error
            ? getUploadErrorMessage(error)
            : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED
      );
    },
    [onError]
  );

  /** 잠금을 먼저 풀고 편집기에 넣는다. 넣기가 실패해도 잠금과 다음 파일은 막지 않는다. */
  const settle = useCallback(
    (editor: Editor, uploadId: string, result: UploadResult) => {
      finishUpload(uploadId, result);
      try {
        applyUploads(editor, (id) => (id === uploadId ? result : undefined));
      } catch (error) {
        fail(error);
      }
    },
    [fail]
  );

  const sendImage = useCallback(
    async (editor: Editor, { file, blobUrl, uploadId }: UploadInfo) => {
      let result: UploadResult = null;
      try {
        const fitted = await fitImage(file);
        if (customImageUpload) {
          const url = await customImageUpload(fitted);
          result = { src: url, isUploading: false };
        } else {
          const { mediaId } = await uploadImageAsync(fitted);
          result = { mediaId, isUploading: false };
        }
      } catch (error) {
        fail(error);
      }
      settle(editor, uploadId, result);
      // 기본 올리기는 저장 전까지 로컬 주소로 미리 보여 준다.
      if (!result || customImageUpload) URL.revokeObjectURL(blobUrl);
    },
    [customImageUpload, uploadImageAsync, fail, settle]
  );

  const sendFile = useCallback(
    async (editor: Editor, { file, blobUrl, uploadId }: UploadInfo) => {
      let result: UploadResult = null;
      try {
        if (customFileUpload) {
          const { url, name, size } = await customFileUpload(file);
          result = { url, name, size, isUploading: false };
        } else {
          const sent = await uploadFileAsync(file);
          result = {
            name: sent.fileName,
            size: sent.sizeBytes,
            mediaId: sent.mediaId,
            isUploading: false,
          };
        }
      } catch (error) {
        fail(error);
      }
      settle(editor, uploadId, result);
      if (!result || customFileUpload) URL.revokeObjectURL(blobUrl);
    },
    [customFileUpload, uploadFileAsync, fail, settle]
  );

  /** 검사를 통과한 것만 임시 번호를 붙여 돌려준다. 걸린 것은 알린다. */
  const prepare = useCallback(
    (
      files: File[],
      check: (file: File) => { valid: boolean; error?: string }
    ): UploadInfo[] =>
      files.flatMap((file) => {
        const validation = check(file);
        if (!validation.valid) {
          onError(validation.error || UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED);
          return [];
        }
        const uploadId = `upload-${Date.now()}-${Math.random()}`;
        // 노드를 넣기 전에 적어야 첫 화면부터 저장이 잠긴다.
        startUpload(uploadId);
        return [{ file, uploadId, blobUrl: URL.createObjectURL(file) }];
      }),
    [onError]
  );

  const handleImageUpload = useCallback(
    async (file: File, editor: Editor | null) => {
      if (!editor) return;
      const [info] = prepare([file], checkEditorImage);
      if (!info) return;
      watchUploads(editor);

      editor
        .chain()
        .focus()
        .setImage({
          src: info.blobUrl,
          isUploading: true,
          mediaId: info.uploadId,
        })
        .run();

      await sendImage(editor, info);
    },
    [prepare, sendImage]
  );

  const handleImageBatchUpload = useCallback(
    async (files: File[], editor: Editor | null) => {
      if (!editor) return;
      const infos = prepare(files, checkEditorImage);
      if (infos.length === 0) return;
      watchUploads(editor);

      editor
        .chain()
        .focus()
        .insertContent(
          infos.map(({ blobUrl, uploadId }) => ({
            type: 'image' as const,
            attrs: { src: blobUrl, isUploading: true, mediaId: uploadId },
          }))
        )
        .run();

      // 한 장씩 차례로: 큰 사진을 한꺼번에 줄이면 메모리가 모자란다.
      for (const info of infos) await sendImage(editor, info);
    },
    [prepare, sendImage]
  );

  const handleFileUpload = useCallback(
    async (file: File, editor: Editor | null) => {
      if (!editor) return;
      const [info] = prepare([file], validateAttachmentFile);
      if (!info) return;
      watchUploads(editor);

      editor
        .chain()
        .focus()
        .insertContent({
          type: 'fileAttachment',
          attrs: {
            url: info.blobUrl,
            name: file.name,
            size: file.size,
            mediaId: info.uploadId,
            isUploading: true,
          },
        })
        .run();

      await sendFile(editor, info);
    },
    [prepare, sendFile]
  );

  const handleFileBatchUpload = useCallback(
    async (files: File[], editor: Editor | null) => {
      if (!editor) return;
      const infos = prepare(files, validateAttachmentFile);
      if (infos.length === 0) return;
      watchUploads(editor);

      editor
        .chain()
        .focus()
        .insertContent(
          infos.map(({ file, uploadId }) => ({
            type: 'fileAttachment' as const,
            attrs: {
              name: file.name,
              size: file.size,
              mediaId: uploadId,
              isUploading: true,
            },
          }))
        )
        .run();

      for (const info of infos) await sendFile(editor, info);
    },
    [prepare, sendFile]
  );

  return {
    handleImageUpload,
    handleImageBatchUpload,
    handleFileUpload,
    handleFileBatchUpload,
  };
};
