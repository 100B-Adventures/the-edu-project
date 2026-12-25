import { type RefObject, useState } from 'react';

import { usePhotoDraft } from '@/features/edit-shell/model/use-photo-draft';
import {
  draftToPhotos,
  notifyDraftTrimmed,
} from '@/features/unit-note/lib/ink-draft';
import {
  clearNoteDraft,
  loadNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import type { PhotoObject } from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui';

const photoSig = (photos: PhotoObject[]) =>
  photos
    .map(
      ({ id, x, y, w, ar, mediaId }) =>
        `${id}:${mediaId ?? ''}:${x}:${y}:${w}:${ar}`
    )
    .join('|');

type Options = {
  solutionNoteId: number;
  versionNo: number;
  fixing: boolean;
  ink: {
    photos: PhotoObject[];
    setPhotos: (photos: PhotoObject[]) => void;
  };
  basePhotosRef: RefObject<PhotoObject[]>;
};

/**
 * 풀이노트 고치기의 사진 초안. 초안 칸은 수정을 열 때 한 번만 읽는다.
 * 그 판보다 새로 저장한 판이 있으면 자동으로 깔지 않고 이어 쓸지 묻는다.
 */
export function useFixPhotoDraft({
  solutionNoteId,
  versionNo,
  fixing,
  ink,
  basePhotosRef,
}: Options) {
  const key = `solnote-photos:${solutionNoteId}`;
  const [stale, setStale] = useState<PhotoObject[] | null>(null);
  const { clear } = usePhotoDraft(
    fixing && !stale ? key : null,
    ink,
    (list) => photoSig(list) === photoSig(basePhotosRef.current),
    {
      restore: false,
      base: { versionNo, photos: basePhotosRef.current },
    }
  );

  /** `base` = 지금 판의 사진. 돌려주는 photos 는 바로 깔 것, stale 은 물어볼 것. */
  const read = async (base: PhotoObject[]) => {
    const none = { photos: null, stale: null };
    try {
      const raw = await loadNoteDraft(key, () =>
        showBottomToast('이 기기에 남긴 초안을 읽지 못했어요.')
      );
      if (!raw) return none;
      const parsed = JSON.parse(raw) as {
        photos?: Parameters<typeof draftToPhotos>[0];
        base?: number;
      };
      if (!parsed.photos) return none;
      const onServer = new Map(base.map((item) => [item.mediaId, item.src]));
      const all = draftToPhotos(parsed.photos).map((photo) =>
        photo.src ? photo : { ...photo, src: onServer.get(photo.mediaId) }
      );
      const list = all.filter(
        (photo) => photo.src || onServer.has(photo.mediaId)
      );
      if (list.length < all.length)
        notifyDraftTrimmed(all.length - list.length);
      if (parsed.base !== undefined && parsed.base < versionNo)
        return { photos: null, stale: list };
      // 빈 목록은 이전 판 사진을 모두 뺀 초안이다.
      return { photos: list, stale: null };
    } catch {
      return none;
    }
  };

  const resume = () => {
    if (!stale) return;
    const known = new Set(
      [...stale, ...basePhotosRef.current].map(({ id }) => id)
    );
    ink.setPhotos([...stale, ...ink.photos.filter(({ id }) => !known.has(id))]);
    setStale(null);
  };
  const discard = () => {
    void clearNoteDraft(key);
    setStale(null);
  };

  return {
    read,
    clear,
    pending: stale !== null,
    ask: setStale,
    resume,
    discard,
  };
}
