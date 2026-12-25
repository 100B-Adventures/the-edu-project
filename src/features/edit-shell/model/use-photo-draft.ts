import { useCallback, useEffect, useRef } from 'react';

import {
  isSubmittedDraft,
  markDraftSubmitted,
} from '@/features/unit-note/lib/draft-submitted';
import {
  INK_AUTOSAVE_MS,
  draftToPhotos,
  notifyDraftSaveFailed,
  notifyDraftTrimmed,
  photosToDraft,
} from '@/features/unit-note/lib/ink-draft';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import type { PhotoObject } from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';

type PhotoStore = {
  photos: PhotoObject[];
  setPhotos: (photos: PhotoObject[]) => void;
};

/**
 * 풀이 화면(day.solve·day.blank)의 종이 풀이 사진을 이 기기에 초안으로 남기고 다시 열면 되살린다(PR-3 노트 초안 규칙과 같다).
 * 획은 패드가 따로 남기므로 사진만 다룬다. 마지막 변화 2초 뒤 저장, 화면을 숨기거나 떠나면 바로 저장.
 * 한 장 3MB·전체 8MB 를 넘거나 읽을 수 없는 사진은 개체째 빼고 알린다(보이는 주소도 바이트도 없는 빈 개체를 만들지 않는다).
 * 사진이 하나도 없으면 초안을 지운다.
 */
export function usePhotoDraft(
  draftKey: string | null,
  store: PhotoStore,
  /** 이전 판 그대로인 사진이면 true: 초안으로 남기지 않는다(풀이노트가 열릴 때 이전 판 사진이 초안으로 복제되지 않게). */
  isBase?: (photos: PhotoObject[]) => boolean,
  /** restore: false 면 화면이 이미 읽어 깔았다. 같은 칸을 두 번 읽으면 두 결과가 어긋나 초안이 지워진다. */
  { restore = true }: { restore?: boolean } = {}
) {
  const storeRef = useRef(store);
  storeRef.current = store;
  const isBaseRef = useRef(isBase);
  isBaseRef.current = isBase;
  const restoredRef = useRef(false);

  useEffect(() => {
    if (!draftKey) return;
    restoredRef.current = false;
    if (!restore) {
      restoredRef.current = true;
      return;
    }
    let alive = true;
    void (async () => {
      try {
        // 못 읽은 칸을 덮거나 지우지 않는 것은 저장소가 막는다. 여기서는 알리기만 한다.
        const raw = await loadNoteDraft(draftKey, () => {
          if (alive) showBottomToast('이 기기에 남긴 초안을 읽지 못했어요.');
        });
        if (!alive || !raw) return;
        const draft = JSON.parse(raw) as {
          photos?: Parameters<typeof draftToPhotos>[0];
          savedAt?: number;
        };
        if (isSubmittedDraft(draftKey, draft.savedAt)) return;
        // 그 사이 새로 붙인 사진이 있으면 덮지 않는다.
        if (storeRef.current.photos.length === 0)
          storeRef.current.setPhotos(draftToPhotos(draft.photos));
      } catch {
        /* 깨진 초안은 무시한다 */
      } finally {
        if (alive) restoredRef.current = true;
      }
    })();
    return () => {
      alive = false;
    };
  }, [draftKey, restore]);

  const write = useCallback(async () => {
    if (!draftKey || !restoredRef.current) return;
    const photos = storeRef.current.photos;
    if (photos.length === 0 || isBaseRef.current?.(photos)) {
      await clearNoteDraft(draftKey);
      return;
    }
    const draft = await photosToDraft(photos, { onTrim: notifyDraftTrimmed });
    await saveNoteDraft(
      draftKey,
      JSON.stringify({ strokes: [], photos: draft, savedAt: Date.now() })
    );
  }, [draftKey]);

  const sig = store.photos
    .map((p) => `${p.id}:${p.x.toFixed(4)}:${p.y.toFixed(4)}:${p.w.toFixed(4)}`)
    .join('|');
  useEffect(() => {
    const timer = window.setTimeout(
      () => void write().catch(notifyDraftSaveFailed),
      INK_AUTOSAVE_MS
    );
    return () => window.clearTimeout(timer);
  }, [sig, write]);

  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden')
        void write().catch(notifyDraftSaveFailed);
    };
    const flushAlways = () => void write().catch(notifyDraftSaveFailed);
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flushAlways);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flushAlways);
    };
  }, [write]);

  /** 제출·저장이 끝났으면 초안을 치운다. */
  const clear = useCallback(() => {
    if (!draftKey) return;
    markDraftSubmitted(draftKey);
    void clearNoteDraft(draftKey);
  }, [draftKey]);
  return { clear };
}
