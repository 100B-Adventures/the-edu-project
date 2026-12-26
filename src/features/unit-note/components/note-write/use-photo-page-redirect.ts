import { useEffect, useRef } from 'react';

import { useRouter } from 'next/navigation';

import { PRIVATE } from '@/shared/constants/route';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

/**
 * 올린 사진·선생님 쪽은 그 사진 위에 쓰는 노트 보기의 펜으로 고친다(M35·A217). 이 화면의 줄 종이는 사진과 자리가 맞지 않는다.
 * 노트 상세가 이 쪽을 확인했는지 돌려준다(불러오는 중·실패에는 어떤 쪽인지 몰라 저장하지 않는다).
 * 남은 초안이나 이미 쓴 것이 있으면 여기서 마저 쓰게 둔다. 판단은 한 번만 한다(초안을 이어 쓴 뒤에 옮기지 않는다).
 */
export const usePhotoPageRedirect = (
  nodeId: number,
  pageId: number | undefined,
  pages: ReadonlyArray<{ pageId: number; source: string }> | undefined,
  { checked, pending }: { checked: boolean; pending: unknown },
  revision: number
) => {
  const page = pages?.find((row) => row.pageId === pageId);
  const source = page?.source;
  const keep = pending !== null || revision > 0;
  const router = useRouter();
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || !checked || source === undefined) return;
    decided.current = true;
    if (keep || source === 'PEN' || !isMvpHShellEnabled()) return;
    const pins = window.location.search.includes('fixPins=')
      ? '&pins=open'
      : '';
    router.replace(
      `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${pageId}&write=1${pins}`
    );
  }, [router, nodeId, pageId, source, checked, keep]);
  return pageId === undefined || page !== undefined;
};
