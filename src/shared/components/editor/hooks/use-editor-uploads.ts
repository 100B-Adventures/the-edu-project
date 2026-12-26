import { useCallback } from 'react';

import { shrinkInkPhoto } from '@/shared/components/drawing/model/upload-ink-photo';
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
  // 실패는 아래 catch 한 곳에서 알린다.
  const {
    uploadAsync: uploadImageAsync,
    uploadBatchAsync: uploadImageBatchAsync,
  } = useImageUpload();

  const {
    uploadAsync: uploadFileAsync,
    uploadBatchAsync: uploadFileBatchAsync,
  } = useFileUpload();

  const handleImageUpload = useCallback(
    async (file: File, editor: Editor | null) => {
      if (!editor) return;

      const validation = checkEditorImage(file);
      if (!validation.valid) {
        onError?.(validation.error || UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED);
        return;
      }

      const blobUrl = URL.createObjectURL(file);
      const uploadId = `upload-${Date.now()}-${Math.random()}`;

      editor
        .chain()
        .focus()
        .setImage({
          src: blobUrl,
          isUploading: true,
          mediaId: uploadId,
        })
        .run();

      try {
        if (customImageUpload) {
          const url = await customImageUpload(await fitImage(file));
          updateImageNode(editor, uploadId, { src: url, isUploading: false });
          URL.revokeObjectURL(blobUrl);
        } else {
          const result = await uploadImageAsync(await fitImage(file));
          updateImageNode(editor, uploadId, {
            mediaId: result.mediaId,
            isUploading: false,
          });
        }
      } catch (error) {
        removeNodeByUploadId(editor, uploadId);
        URL.revokeObjectURL(blobUrl);

        const errorMessage =
          error instanceof Error
            ? getUploadErrorMessage(error)
            : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
        onError?.(errorMessage);
      }
    },
    [customImageUpload, uploadImageAsync, onError]
  );

  const handleImageBatchUpload = useCallback(
    async (files: File[], editor: Editor | null) => {
      if (!editor || files.length === 0) return;

      const uploadInfos = files
        .map((file) => {
          const validation = checkEditorImage(file);
          if (!validation.valid) {
            onError?.(validation.error || UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED);
            return null;
          }

          const blobUrl = URL.createObjectURL(file);
          const uploadId = `upload-${Date.now()}-${Math.random()}`;
          return { file, blobUrl, uploadId };
        })
        .filter((info): info is NonNullable<typeof info> => info !== null);

      if (uploadInfos.length === 0) return;

      const imageNodes = uploadInfos.map(({ blobUrl, uploadId }) => ({
        type: 'image' as const,
        attrs: {
          src: blobUrl,
          isUploading: true,
          mediaId: uploadId,
        },
      }));

      editor.chain().focus().insertContent(imageNodes).run();

      try {
        if (customImageUpload) {
          for (const { file, blobUrl, uploadId } of uploadInfos) {
            try {
              const url = await customImageUpload(await fitImage(file));
              updateImageNode(editor, uploadId, {
                src: url,
                isUploading: false,
              });
              URL.revokeObjectURL(blobUrl);
            } catch (error) {
              removeNodeByUploadId(editor, uploadId);
              URL.revokeObjectURL(blobUrl);

              const errorMessage =
                error instanceof Error
                  ? getUploadErrorMessage(error)
                  : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
              onError?.(errorMessage);
            }
          }
        } else {
          const results = await uploadImageBatchAsync(
            await Promise.all(uploadInfos.map((info) => fitImage(info.file)))
          );

          results.forEach((result, index) => {
            const uploadInfo = uploadInfos[index];
            if (!uploadInfo) return;
            updateImageNode(editor, uploadInfo.uploadId, {
              mediaId: result.mediaId,
              isUploading: false,
            });
          });
        }
      } catch (error) {
        for (const { blobUrl, uploadId } of uploadInfos) {
          removeNodeByUploadId(editor, uploadId);
          URL.revokeObjectURL(blobUrl);
        }

        const errorMessage =
          error instanceof Error
            ? getUploadErrorMessage(error)
            : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
        onError?.(errorMessage);
      }
    },
    [customImageUpload, uploadImageBatchAsync, onError]
  );

  const handleFileUpload = useCallback(
    async (file: File, editor: Editor | null) => {
      if (!editor) return;

      const validation = validateAttachmentFile(file);
      if (!validation.valid) {
        onError?.(validation.error || UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED);
        return;
      }

      const uploadId = `upload-${Date.now()}-${Math.random()}`;
      const blobUrl = URL.createObjectURL(file);

      editor
        .chain()
        .focus()
        .insertContent({
          type: 'fileAttachment',
          attrs: {
            url: blobUrl,
            name: file.name,
            size: file.size,
            mediaId: uploadId,
            isUploading: true,
          },
        })
        .run();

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
        removeNodeByUploadId(editor, uploadId);
        URL.revokeObjectURL(blobUrl);

        const errorMessage =
          error instanceof Error
            ? getUploadErrorMessage(error)
            : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
        onError?.(errorMessage);
      }
    },
    [customFileUpload, uploadFileAsync, onError]
  );

  const handleFileBatchUpload = useCallback(
    async (files: File[], editor: Editor | null) => {
      if (!editor || files.length === 0) return;

      const uploadInfos = files
        .map((file) => {
          const validation = validateAttachmentFile(file);
          if (!validation.valid) {
            onError?.(validation.error || UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED);
            return null;
          }

          const uploadId = `upload-${Date.now()}-${Math.random()}`;
          const blobUrl = URL.createObjectURL(file);
          return { file, blobUrl, uploadId };
        })
        .filter((info): info is NonNullable<typeof info> => info !== null);

      if (uploadInfos.length === 0) return;

      const fileNodes = uploadInfos.map(({ file, uploadId }) => ({
        type: 'fileAttachment' as const,
        attrs: {
          name: file.name,
          size: file.size,
          mediaId: uploadId,
          isUploading: true,
        },
      }));

      editor.chain().focus().insertContent(fileNodes).run();

      try {
        if (customFileUpload) {
          for (const { blobUrl, uploadId, file } of uploadInfos) {
            try {
              const { url, name, size } = await customFileUpload(file);
              updateFileNode(editor, uploadId, {
                url,
                name,
                size,
                isUploading: false,
              });
              URL.revokeObjectURL(blobUrl);
            } catch (error) {
              removeNodeByUploadId(editor, uploadId);
              URL.revokeObjectURL(blobUrl);

              const errorMessage =
                error instanceof Error
                  ? getUploadErrorMessage(error)
                  : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
              onError?.(errorMessage);
            }
          }
        } else {
          const results = await uploadFileBatchAsync(
            uploadInfos.map((info) => info.file)
          );

          results.forEach((result, index) => {
            const uploadInfo = uploadInfos[index];
            if (!uploadInfo) return;
            updateFileNode(editor, uploadInfo.uploadId, {
              name: result.fileName,
              size: result.sizeBytes,
              mediaId: result.mediaId,
              isUploading: false,
            });
          });
        }
      } catch (error) {
        for (const { blobUrl, uploadId } of uploadInfos) {
          removeNodeByUploadId(editor, uploadId);
          URL.revokeObjectURL(blobUrl);
        }

        const errorMessage =
          error instanceof Error
            ? getUploadErrorMessage(error)
            : UPLOAD_ERROR_MESSAGES.UPLOAD_FAILED;
        onError?.(errorMessage);
      }
    },
    [customFileUpload, uploadFileBatchAsync, onError]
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
      const transaction = editor.state.tr.setNodeMarkup(nodePos, undefined, {
        ...node.attrs,
        ...updates,
      });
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
      const transaction = editor.state.tr.setNodeMarkup(nodePos, undefined, {
        ...node.attrs,
        ...updates,
      });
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
    const transaction = editor.state.tr.delete(nodePos, nodePos + nodeSize);
    editor.view.dispatch(transaction);
  }
}
