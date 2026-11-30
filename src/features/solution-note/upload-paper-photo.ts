import { api } from '@/shared/api';
import type { PresignBatchResponse } from '@/shared/components/editor';

/** 풀이노트에 붙이는 종이 풀이 사진은 한 번에 최대 다섯 장이다(백엔드 계약). */
export const MAX_PAPER_PHOTOS = 5;

/**
 * 종이에 쓴 풀이 사진 한 장을 올린다(presign-batch → PUT). 돌려주는 값은 풀이노트 생성 요청 `mediaIds` 에 싣는 mediaId.
 * 실패하면 던진다. 호출한 쪽이 "다시 시도" 를 보인다.
 */
export const uploadPaperPhoto = async (file: File): Promise<string> => {
  const contentType = file.type || 'image/jpeg';
  const presign = await api.private.post<PresignBatchResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: [
        {
          fileName: file.name || 'paper-solution.jpg',
          contentType,
          sizeBytes: file.size,
          targetType: 'SOLUTION_NOTE_PAPER',
        },
      ],
    }
  );
  const item = presign.data.mediaAssetList[0];
  if (!item) throw new Error('사진 업로드 주소를 받지 못했어요.');
  const response = await fetch(item.uploadUrl, {
    method: 'PUT',
    headers: item.headers,
    body: file,
  });
  if (!response.ok) throw new Error('사진 업로드에 실패했어요.');
  return item.mediaId;
};
