import { useEffect, useRef } from 'react';

import { useRouter } from 'next/navigation';

import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PRIVATE } from '@/shared/constants/route';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

import type { SavedHandwriting } from './saved-handwriting';

/**
 * 이 화면에 남은 초안의 획·사진을 노트 보기의 초안 칸으로 옮긴다. 보기 쪽에 초안이 이미 있으면 둘 다 그대로 둔다.
 * 옮긴 원본은 `moved:` 칸에 남긴다(글처럼 보기 화면에 없는 것을 잃지 않는다). 실패하면 원본 칸이 그대로다.
 */
const handOffDraft = async (
  nodeId: number,
  pageId: number,
  draft: SavedHandwriting
) => {
  const writeKey = `${nodeId}:${pageId}`;
  const viewKey = `view:${writeKey}`;
  // 옛 사진 한 장 초안은 형식이 달라 옮기지 않는다.
  if (draft.photo) return false;
  let unreadable = false;
  const existing = await loadNoteDraft(viewKey, () => (unreadable = true));
  const raw = await loadNoteDraft(writeKey, () => (unreadable = true));
  if (unreadable || existing || !raw) return false;
  if (draft.strokes.length > 0 || draft.photos?.length)
    await saveNoteDraft(
      viewKey,
      JSON.stringify({
        base: (JSON.parse(raw) as { base?: number }).base,
        strokes: draft.strokes,
        photos: draft.photos ?? [],
      })
    );
  await saveNoteDraft(`moved:${writeKey}`, raw);
  await clearNoteDraft(writeKey);
  // 글·제목은 노트 보기에 자리가 없어 옮긴 칸에만 남는다.
  return !draft.text.trim() && !draft.title?.trim();
};

/**
 * 올린 사진·선생님 쪽은 그 사진 위에 쓰는 노트 보기의 펜으로 고친다(M35·A217). 이 화면의 줄 종이는 사진과 자리가 맞지 않는다.
 * `editable` 은 노트 상세가 이 쪽을 직접 쓴 쪽으로 확인했을 때만 참이다(모르는 동안에는 종이를 잠근다).
 */
export const usePhotoPageRedirect = (
  nodeId: number,
  pageId: number | undefined,
  query: {
    data?: {
      detail?: {
        pages: ReadonlyArray<{ pageId: number; source: string }>;
      } | null;
    };
    isFetching?: boolean;
    isError?: boolean;
    fetchStatus?: string;
  },
  { checked, pending }: { checked: boolean; pending: SavedHandwriting | null }
) => {
  const page = query.data?.detail?.pages.find((row) => row.pageId === pageId);
  const moves =
    page?.source !== undefined && page.source !== 'PEN' && isMvpHShellEnabled();
  const router = useRouter();
  const decided = useRef(false);
  useEffect(() => {
    if (decided.current || !checked || !moves || pageId === undefined) return;
    decided.current = true;
    const pins = window.location.search.includes('fixPins=')
      ? '&pins=open'
      : '';
    void (
      pending ? handOffDraft(nodeId, pageId, pending) : Promise.resolve(true)
    )
      .catch(() => false)
      .then((moved) => {
        if (!moved)
          showBottomToast(
            '쓰던 초안에 옮기지 못한 것이 있어요. 이 기기에 남아 있어요.'
          );
        router.replace(
          `${PRIVATE.DASHBOARD.UNIT_NOTE_ROOM(nodeId)}?pageId=${pageId}&write=1${pins}`
        );
      });
  }, [router, nodeId, pageId, moves, checked, pending]);
  const found = pageId === undefined || page !== undefined;
  return {
    // 상세를 읽었거나 실패했는데 이 쪽이 없다. 오프라인이면 조회가 멈춘 채(paused) 실패로 치지 않는다.
    unknown:
      !found &&
      !query.isFetching &&
      (query.fetchStatus === 'paused' ||
        Boolean(query.isError) ||
        query.data !== undefined),
    editable: pageId === undefined || (page !== undefined && !moves),
  };
};
