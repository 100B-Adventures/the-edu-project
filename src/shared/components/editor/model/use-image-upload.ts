import { api } from '@/shared/api';
import { useMutation } from '@tanstack/react-query';

import {
  MediaUploadResult,
  PresignBatchResponse,
  UseImageUploadOptions,
} from '../types';
import { PRESIGN_REQUEST, putSignal } from './put-signal';

type UploadImageParams = {
  file: File;
  presignPath: string;
};

type UploadImageBatchParams = {
  files: File[];
  presignPath: string;
};

const uploadImageApi = async ({
  file,
  presignPath,
}: UploadImageParams): Promise<MediaUploadResult> => {
  // Presign URL 요청
  const presignData = await api.private.post<PresignBatchResponse>(
    presignPath,
    {
      mediaAssetList: [
        {
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
          targetType: 'PENDING_ATTACHMENT',
        },
      ],
    },
    PRESIGN_REQUEST
  );

  const mediaAsset = presignData.data.mediaAssetList[0];

  if (!mediaAsset) {
    throw new Error('이미지 업로드 정보를 가져오는데 실패했습니다.');
  }

  // Presigned URL로 파일 업로드
  const uploadResponse = await fetch(mediaAsset.uploadUrl, {
    method: 'PUT',
    headers: mediaAsset.headers,
    body: file,
    signal: putSignal(file),
  });

  if (!uploadResponse.ok) {
    throw new Error('이미지 업로드에 실패했습니다.');
  }

  return {
    mediaId: mediaAsset.mediaId,
    mediaUrl: `media://${mediaAsset.mediaId}`,
    fileName: file.name,
    sizeBytes: file.size,
  };
};

// 배치 업로드 API
const uploadImageBatchApi = async ({
  files,
  presignPath,
}: UploadImageBatchParams): Promise<MediaUploadResult[]> => {
  if (files.length === 0) {
    return [];
  }

  // 모든 파일에 대한 Presign URL 요청
  const presignData = await api.private.post<PresignBatchResponse>(
    presignPath,
    {
      mediaAssetList: files.map((file) => ({
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
        targetType: 'PENDING_ATTACHMENT',
      })),
    },
    PRESIGN_REQUEST
  );

  // 모든 파일을 병렬로 업로드
  const uploadPromises = presignData.data.mediaAssetList.map(
    async (mediaAsset, index) => {
      const file = files[index];
      if (!file || !mediaAsset) {
        throw new Error('이미지 업로드 정보를 가져오는데 실패했습니다.');
      }

      const uploadResponse = await fetch(mediaAsset.uploadUrl, {
        method: 'PUT',
        headers: mediaAsset.headers,
        body: file,
        signal: putSignal(file),
      });

      if (!uploadResponse.ok) {
        throw new Error(`${file.name} 업로드에 실패했습니다.`);
      }

      return {
        mediaId: mediaAsset.mediaId,
        mediaUrl: `media://${mediaAsset.mediaId}`,
        fileName: file.name,
        sizeBytes: file.size,
      };
    }
  );

  return Promise.all(uploadPromises);
};

export const useImageUpload = (options?: UseImageUploadOptions) => {
  const presignPath = options?.presignPath ?? '/common/media/presign-batch';
  const mutation = useMutation({
    mutationFn: (file: File) => uploadImageApi({ file, presignPath }),
    onSuccess: (result) => {
      options?.onSuccess?.(result);
    },
    onError: (error: Error) => {
      options?.onError?.(error);
    },
  });

  const batchMutation = useMutation({
    mutationFn: (files: File[]) => uploadImageBatchApi({ files, presignPath }),
  });

  return {
    upload: mutation.mutate,
    uploadAsync: mutation.mutateAsync,
    uploadBatch: batchMutation.mutate,
    uploadBatchAsync: batchMutation.mutateAsync,
    isUploading: mutation.isPending || batchMutation.isPending,
    error: mutation.error || batchMutation.error,
    reset: () => {
      mutation.reset();
      batchMutation.reset();
    },
  };
};
