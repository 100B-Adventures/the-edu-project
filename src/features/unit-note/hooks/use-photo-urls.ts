import type { PhotoObject } from '@/shared/components/drawing';
import { useQuery } from '@tanstack/react-query';

import { collaborationApi } from '../api/collaboration-api';

/**
 * 다시 연 노트의 사진 개체가 가리키는 보이는 주소(NB-23). 이 쪽에 저장된 사진의 mediaId 만 한 번에 받는다.
 * 방금 붙인 사진은 로컬 주소(photo.src)가 있어 부르지 않는다. 쪽이 아직 없으면(새 노트) 부르지 않는다.
 */
export const usePhotoUrls = (
  pageId: number | undefined,
  photos: PhotoObject[]
): Record<string, string> => {
  const ids = photos
    .filter((photo) => photo.mediaId && !photo.src)
    .map((photo) => photo.mediaId as string);
  const key = [...new Set(ids)].sort().join(',');
  const query = useQuery({
    queryKey: ['unit-note', 'photo-urls', pageId, key],
    queryFn: () =>
      collaborationApi.photoUrls(pageId as number, [...new Set(ids)]),
    enabled: pageId !== undefined && ids.length > 0,
    // 보이는 주소는 일정 시간 뒤 만료된다. 한동안은 그대로 쓰고, 오래 머문 화면은 다시 받는다.
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
  return query.data?.urls ?? {};
};
