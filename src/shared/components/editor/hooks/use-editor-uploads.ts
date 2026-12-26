import { useCallback } from 'react';

import {
  PhotoUploadError,
  shrinkInkPhoto,
} from '@/shared/components/drawing/model/upload-ink-photo';
import {
  IMAGE_UPLOAD_CONFIG,
  UPLOAD_ERROR_MESSAGES,
} from '@/shared/components/editor/constants';
import { useFileUpload } from '@/shared/components/editor/model/use-file-upload';
import { useImageUpload } from '@/shared/components/editor/model/use-image-upload';
import {
  checkEditorImage,
  getUploadErrorMessage,
  validateAttachmentFile,
} from '@/shared/components/editor/utils';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { Editor } from '@tiptap/react';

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
    (editor: Editor, uploadId: string, blobUrl: string, error: unknown) => {
      removeNodeByUploadId(editor, uploadId);
      URL.revokeObjectURL(blobUrl);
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

  const sendImage = useCallback(
    async (editor: Editor, { file, blobUrl, uploadId }: UploadInfo) => {
      try {
        const fitted = await fitImage(file);
        if (customImageUpload) {
          const url = await customImageUpload(fitted);
          updateImageNode(editor, uploadId, { src: url, isUploading: false });
          URL.revokeObjectURL(blobUrl);
        } else {
          const { mediaId } = await uploadImageAsync(fitted);
          updateImageNode(editor, uploadId, { mediaId, isUploading: false });
        }
      } catch (error) {
        fail(editor, uploadId, blobUrl, error);
      }
    },
    [customImageUpload, uploadImageAsync, fail]
  );

  const sendFile = useCallback(
    async (editor: Editor, { file, blobUrl, uploadId }: UploadInfo) => {
      try {
        if (customFileUpload) {
          const { url, name, size } = await customFileUpload(file);
          updateFileNode(editor, uploadId, {
            url,
            name,
            size,
            isUploading: false,
          });
          URL.revokeObjectURL(blobUrl);
        } else {
          const result = await uploadFileAsync(file);
          updateFileNode(editor, uploadId, {
            name: result.fileName,
            size: result.sizeBytes,
            mediaId: result.mediaId,
            isUploading: false,
          });
        }
      } catch (error) {
        fail(editor, uploadId, blobUrl, error);
      }
    },
    [customFileUpload, uploadFileAsync, fail]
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
        return [{ file, uploadId, blobUrl: URL.createObjectURL(file) }];
      }),
    [onError]
  );

  const handleImageUpload = useCallback(
    async (file: File, editor: Editor | null) => {
      if (!editor) return;
      const [info] = prepare([file], checkEditorImage);
      if (!info) return;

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

// Helper functions
function updateImageNode(
  editor: Editor,
  uploadId: string,
  updates: { src?: string; mediaId?: string; isUploading: boolean }
): void {
  let nodePos: number | null = null;

  editor.state.doc.descendants((node, pos) => {
    if (
      nodePos === null &&
      node.type.name === 'image' &&
      node.attrs.mediaId === uploadId
    ) {
      nodePos = pos;
      return false;
    }
  });

  if (nodePos !== null) {
    const node = editor.state.doc.nodeAt(nodePos);
    if (node) {
      const transaction = editor.state.tr
        .setNodeMarkup(nodePos, undefined, { ...node.attrs, ...updates })
        .setMeta('addToHistory', false);
      editor.view.dispatch(transaction);
    }
  }
}

function updateFileNode(
  editor: Editor,
  uploadId: string,
  updates: {
    url?: string;
    name?: string;
    size?: number;
    mediaId?: string;
    isUploading: boolean;
  }
): void {
  let nodePos: number | null = null;

  editor.state.doc.descendants((node, pos) => {
    if (
      nodePos === null &&
      node.type.name === 'fileAttachment' &&
      node.attrs.mediaId === uploadId
    ) {
      nodePos = pos;
      return false;
    }
  });

  if (nodePos !== null) {
    const node = editor.state.doc.nodeAt(nodePos);
    if (node) {
      const transaction = editor.state.tr
        .setNodeMarkup(nodePos, undefined, { ...node.attrs, ...updates })
        .setMeta('addToHistory', false);
      editor.view.dispatch(transaction);
    }
  }
}

function removeNodeByUploadId(editor: Editor, uploadId: string): void {
  let nodePos: number | null = null;
  let nodeSize = 0;

  editor.state.doc.descendants((node, pos) => {
    if (
      nodePos === null &&
      (node.type.name === 'image' || node.type.name === 'fileAttachment') &&
      node.attrs.mediaId === uploadId
    ) {
      nodePos = pos;
      nodeSize = node.nodeSize;
      return false;
    }
  });

  if (nodePos !== null) {
    const transaction = editor.state.tr
      .delete(nodePos, nodePos + nodeSize)
      .setMeta('addToHistory', false);
    editor.view.dispatch(transaction);
  }
}
