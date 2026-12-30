import { useEffect, useRef } from 'react';

import { useRouter } from 'next/navigation';

import {
  draftPhotoToFile,
  photoToStoredBackground,
} from '@/features/unit-note/lib/draft-photo';
import {
  legacyPhotoToObject,
  photosToDraft,
} from '@/features/unit-note/lib/ink-draft';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { PRIVATE } from '@/shared/constants/route';
import { createId } from '@/shared/lib/create-id';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

import type { SavedHandwriting } from './saved-handwriting';

/** 옮기고 남은 것. 없으면 null. 글은 화면에 있는 말로만 알린다(남긴 칸을 여는 화면은 없다). */
type Left = string | null;

const LEFT_OTHER = '앞서 쓰던 필기는 이 화면으로 옮기지 못했어요.';
const LEFT_TEXT = '앞서 쓰던 초안의 글은 이 화면으로 옮기지 못했어요.';
const LEFT_PHOTO =
  '앞서 고른 종이 사진은 옮기지 못했어요. 사진을 다시 올려 주세요.';

/**
 * 옛 형식 초안의 사진 한 장 → 사진 개체 하나(긴 변 1200px 로 줄여 초안 한도 안에 둔다). 못 읽으면 null.
 * `legacy` 표시는 뺀다: 저장 판의 옛 배경이 아니라서, 그 쪽 그림을 감추는 근거가 되면 안 된다.
 */
const oldDraftPhoto = async (draft: SavedHandwriting) => {
  if (!draft.photo) return null;
  try {
    const small = await photoToStoredBackground(
      await draftPhotoToFile(draft.photo)
    );
    const object = await legacyPhotoToObject(small, draft.strokes);
    if (!object) return null;
    // 변환이 주는 옛 배경 고정 id 는 저장 판의 배경 몫이다. 여기 사진은 새 사진이라 새 id 를 준다.
    const [stored] = await photosToDraft([
      { ...object, id: createId(), legacy: false },
    ]);
    return stored ?? null;
  } catch {
    return null;
  }
};

/**
 * 이 화면에 남은 초안의 획·사진을 노트 보기의 초안 칸으로 옮긴다. 보기 쪽에 초안이 이미 있으면 둘 다 그대로 둔다.
 * 옮긴 원본은 `moved:` 칸에 남긴다(글처럼 보기 화면에 없는 것을 잃지 않는다). 실패하면 원본 칸이 그대로다.
 */
const handOffDraft = async (
  nodeId: number,
  pageId: number,
  draft: SavedHandwriting
): Promise<Left> => {
  const writeKey = `${nodeId}:${pageId}`;
  const viewKey = `view:${writeKey}`;
  let unreadable = false;
  const existing = await loadNoteDraft(viewKey, () => (unreadable = true));
  const raw = await loadNoteDraft(writeKey, () => (unreadable = true));
  if (unreadable || existing || !raw) return LEFT_OTHER;
  const photos = [...(draft.photos ?? [])];
  let lostPhoto = false;
  if (photos.length === 0 && draft.photo) {
    const moved = await oldDraftPhoto(draft);
    if (moved) photos.push(moved);
    else lostPhoto = true;
  }
  if (draft.strokes.length > 0 || photos.length > 0)
    await saveNoteDraft(
      viewKey,
      JSON.stringify({
        base: (JSON.parse(raw) as { base?: number }).base,
        strokes: draft.strokes,
        photos,
      })
    );
  await saveNoteDraft(`moved:${writeKey}`, raw);
  await clearNoteDraft(writeKey);
  if (lostPhoto) return LEFT_PHOTO;
  // 글·제목은 노트 보기에 자리가 없다.
  return draft.text.trim() || draft.title?.trim() ? LEFT_TEXT : null;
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
      pending ? handOffDraft(nodeId, pageId, pending) : Promise.resolve(null)
    )
      .catch(() => LEFT_OTHER)
      .then((left) => {
        if (left) showBottomToast(left);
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
