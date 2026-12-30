import { useCallback, useEffect, useRef, useState } from 'react';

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

const sigOf = (photos: PhotoObject[]) =>
  photos
    .map((p) => `${p.id}:${p.x.toFixed(4)}:${p.y.toFixed(4)}:${p.w.toFixed(4)}`)
    .join('|');

/** 화면이 읽어 쥐고 학생에게 묻는 중인 초안. */
export type HeldDraft = { photos: PhotoObject[]; versionNo?: number };

/** 못 읽은 채 낸 뒤 남은 초안: 다음에는 자동으로 깔지 않고 묻는다. */
const askKey = (draftKey: string) => `draft-ask:${draftKey}`;
/** 예전 판이 낸 뒤 못 지운 초안에 남긴 표시. */
const submittedKey = (draftKey: string) => `draft-submitted:${draftKey}`;
const mustAsk = (draftKey: string) => {
  try {
    return [askKey(draftKey), submittedKey(draftKey)].some(
      (key) => window.localStorage.getItem(key) !== null
    );
  } catch {
    return false;
  }
};
const setAsk = (draftKey: string, ask: boolean) => {
  try {
    if (ask) window.localStorage.setItem(askKey(draftKey), '1');
    else {
      window.localStorage.removeItem(askKey(draftKey));
      window.localStorage.removeItem(submittedKey(draftKey));
    }
  } catch {
    // 저장이 막힌 기기에서는 표시 없이 간다.
  }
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
  {
    restore = true,
    base,
    held = null,
  }: {
    /** false 면 화면이 이미 읽어 깔았다. 같은 칸을 두 번 읽으면 두 결과가 어긋나 초안이 지워진다. */
    restore?: boolean;
    /** 고치는 중인 이전 판. 그 사진은 서버에 있으므로 초안에는 참조와 배치만 담는다. */
    base?: { versionNo: number; photos: PhotoObject[] };
    held?: HeldDraft | null;
  } = {}
) {
  const storeRef = useRef(store);
  storeRef.current = store;
  const isBaseRef = useRef(isBase);
  isBaseRef.current = isBase;
  const restoredRef = useRef(false);
  const baseRef = useRef(base);
  baseRef.current = base;
  const clearedSigRef = useRef<string | null>(null);
  const heldRef = useRef(held);
  heldRef.current = held;
  /** 묻는 중에 새로 붙인 사진을 초안 칸에 덧붙인 적이 있다. */
  const addedRef = useRef(false);
  /** 묻는 중에 낸 사진. 묻던 초안에 다시 덧붙이지 않는다. */
  const sentRef = useRef(new Set<string>());
  const [pending, setPending] = useState<PhotoObject[] | null>(null);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  useEffect(() => {
    if (!draftKey) return;
    restoredRef.current = false;
    clearedSigRef.current = null;
    addedRef.current = false;
    setPending(null);
    if (!restore) {
      restoredRef.current = true;
      return;
    }
    let alive = true;
    let asking = false;
    void (async () => {
      try {
        // 못 읽은 칸을 덮거나 지우지 않는 것은 저장소가 막는다. 여기서는 알리기만 한다.
        const raw = await loadNoteDraft(draftKey, () => {
          if (alive) showBottomToast('이 기기에 남긴 초안을 읽지 못했어요.');
        });
        if (!alive || !raw) return;
        const draft = JSON.parse(raw) as {
          photos?: Parameters<typeof draftToPhotos>[0];
        };
        const list = draftToPhotos(draft.photos);
        if (mustAsk(draftKey) && list.length > 0) {
          asking = true;
          setPending(list);
          return;
        }
        // 그 사이 새로 붙인 사진이 있으면 덮지 않는다.
        if (storeRef.current.photos.length === 0)
          storeRef.current.setPhotos(list);
      } catch {
        /* 깨진 초안은 무시한다 */
      } finally {
        // 고르기 전에는 남은 초안을 덮지 않는다.
        if (alive && !asking) restoredRef.current = true;
      }
    })();
    return () => {
      alive = false;
    };
  }, [draftKey, restore]);

  const save = useCallback(
    async (photos: PhotoObject[], versionNo?: number) => {
      const onServer = new Set(
        baseRef.current?.photos.map((photo) => photo.mediaId)
      );
      const draft = await photosToDraft(
        photos.map((photo) =>
          photo.mediaId && onServer.has(photo.mediaId)
            ? { ...photo, src: undefined }
            : photo
        ),
        { onTrim: notifyDraftTrimmed }
      );
      await saveNoteDraft(
        draftKey as string,
        JSON.stringify({ strokes: [], photos: draft, base: versionNo })
      );
    },
    [draftKey]
  );

  /** 묻는 중인 초안은 덮지 않고, 새로 붙인 사진만 뒤에 덧붙여 남긴다. */
  const saveHeld = useCallback(
    async (waiting: HeldDraft) => {
      const known = new Set(
        [...waiting.photos, ...(baseRef.current?.photos ?? [])].map(
          ({ id }) => id
        )
      );
      const added = storeRef.current.photos.filter(
        ({ id }) => !known.has(id) && !sentRef.current.has(id)
      );
      if (added.length === 0 && !addedRef.current) return;
      addedRef.current = added.length > 0;
      await save([...waiting.photos, ...added], waiting.versionNo);
    },
    [save]
  );

  const write = useCallback(async () => {
    if (!draftKey) return;
    const waiting = pendingRef.current
      ? { photos: pendingRef.current }
      : heldRef.current;
    if (waiting) return saveHeld(waiting);
    if (!restoredRef.current) return;
    const photos = storeRef.current.photos;
    // 방금 낸 그대로면 다시 남기지 않는다.
    if (clearedSigRef.current === sigOf(photos)) return;
    const isBaseNow = isBaseRef.current;
    if (isBaseNow ? isBaseNow(photos) : photos.length === 0) {
      await clearNoteDraft(draftKey);
      return;
    }
    await save(photos, baseRef.current?.versionNo);
  }, [draftKey, save, saveHeld]);

  const sig = sigOf(store.photos);
  // 묻기가 끝나면 사진이 그대로여도 한 번 남긴다.
  const asking = pending !== null || held !== null;
  useEffect(() => {
    const timer = window.setTimeout(
      () => void write().catch(notifyDraftSaveFailed),
      INK_AUTOSAVE_MS
    );
    return () => window.clearTimeout(timer);
  }, [sig, write, asking]);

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

  /** 제출·저장이 끝났으면 초안을 치운다. 보여 주지 못한 초안은 남기고 다음에 묻는다. */
  const clear = useCallback(() => {
    if (!draftKey) return;
    const waiting = pendingRef.current
      ? { photos: pendingRef.current }
      : heldRef.current;
    if (waiting) {
      // 낸 사진은 빼고, 보여 주기만 한 초안만 남긴다.
      storeRef.current.photos.forEach(({ id }) => sentRef.current.add(id));
      if (addedRef.current) {
        addedRef.current = false;
        void save(waiting.photos, waiting.versionNo).catch(
          notifyDraftSaveFailed
        );
      }
      clearedSigRef.current = sigOf(storeRef.current.photos);
      return;
    }
    clearedSigRef.current = sigOf(storeRef.current.photos);
    void clearNoteDraft(draftKey).then((cleared) => setAsk(draftKey, !cleared));
  }, [draftKey, save]);

  const settle = useCallback(() => {
    if (draftKey) setAsk(draftKey, false);
    restoredRef.current = true;
    pendingRef.current = null;
    addedRef.current = false;
    setPending(null);
  }, [draftKey]);
  const resume = useCallback(() => {
    const draft = pendingRef.current;
    if (!draft) return;
    const ids = new Set(draft.map(({ id }) => id));
    storeRef.current.setPhotos([
      ...draft,
      ...storeRef.current.photos.filter(({ id }) => !ids.has(id)),
    ]);
    settle();
  }, [settle]);
  const discard = useCallback(() => {
    if (draftKey) void clearNoteDraft(draftKey);
    settle();
  }, [draftKey, settle]);

  return { clear, pending: pending !== null, resume, discard };
}
