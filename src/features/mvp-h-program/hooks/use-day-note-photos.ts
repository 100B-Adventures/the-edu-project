import { useCallback, useEffect, useRef, useState } from 'react';

import {
  blobToDataUrl,
  draftToPhotos,
  photosToDraft,
} from '@/features/unit-note/lib/ink-draft';
import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from '@/features/unit-note/lib/note-draft-store';
import { shrinkInkPhoto } from '@/shared/components/drawing/model/upload-ink-photo';

export const MAX_NOTE_PHOTOS = 6;

export const PHOTO_NOT_KEPT =
  '사진을 이 기기에 남기지 못했어요. 새로고침하면 사라지니 이 화면에서 바로 제출해 주세요.';
export const PHOTO_NOT_REMOVED =
  '이 기기에 남긴 사진을 지우지 못했어요. 새로고침하면 뺀 사진이 다시 보일 수 있어요.';
export const PHOTO_UNREAD =
  '이 기기에 남긴 사진을 읽지 못했어요. 새로고침해 다시 확인해 주세요.';
export const PHOTO_FULL = `종이 노트 사진은 ${MAX_NOTE_PHOTOS}장까지 함께 낼 수 있어요.`;

type NotePhoto = { id: string; file: File; dataUrl: string | null };

/** 보관 칸 하나(계정·일차). 늦게 끝난 일이 다른 칸에 쓰지 않게 목록과 순서를 칸마다 따로 쥔다. */
type Slot = { key?: string; items: NotePhoto[]; queue: Promise<void> };
const emptySlot = (key?: string): Slot => ({
  key,
  items: [],
  queue: Promise.resolve(),
});

const toFile = (dataUrl: string, id: string) => {
  const [head = '', body = ''] = dataUrl.split(',');
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const type = /^data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
  return new File([bytes], `${id}.jpg`, { type });
};

/** 보관 용량을 넘지 않게 노트 사진과 같은 크기로 줄인다. 못 줄이는 형식은 원본 그대로 둔다. */
const shrink = async (file: File) => {
  try {
    const { blob } = await shrinkInkPhoto(file);
    return new File([blob], file.name, { type: blob.type });
  } catch {
    return file;
  }
};

/**
 * 58일 일차의 종이 노트 사진. 제출 전까지 이 기기의 노트 초안 보관소에 계정·일차별로 남기고 다시 열면 되살린다.
 * 붙이고 빼는 즉시 남기며, 남기지 못하면 onProblem 으로 알린다.
 */
export function useDayNotePhotos(
  key: string | undefined,
  onProblem: (message: string) => void
) {
  const [photos, setPhotos] = useState<File[]>([]);
  const slotRef = useRef<Slot>(emptySlot());
  const problemRef = useRef(onProblem);
  problemRef.current = onProblem;

  const show = useCallback((slot: Slot) => {
    if (slot === slotRef.current)
      setPhotos(slot.items.map((item) => item.file));
  }, []);

  const enqueue = useCallback((job: (slot: Slot) => Promise<void>) => {
    const slot = slotRef.current;
    slot.queue = slot.queue
      .then(() => job(slot))
      .catch(() => problemRef.current(PHOTO_NOT_KEPT));
    return slot.queue;
  }, []);

  const keep = useCallback(async ({ key, items }: Slot) => {
    if (!key) return;
    if (items.length === 0) {
      if (!(await clearNoteDraft(key))) problemRef.current(PHOTO_NOT_REMOVED);
      return;
    }
    const draft = await photosToDraft(
      items.map((item) => ({
        id: item.id,
        mediaId: null,
        x: 0,
        y: 0,
        w: 1,
        ar: 1,
        src: item.dataUrl ?? undefined,
      }))
    );
    await saveNoteDraft(key, JSON.stringify({ strokes: [], photos: draft }));
    // 용량 상한을 넘거나 읽지 못한 사진은 목록에서 빠진다.
    if (draft.length < items.length) problemRef.current(PHOTO_NOT_KEPT);
  }, []);

  useEffect(() => {
    if (slotRef.current.key && slotRef.current.key !== key) {
      slotRef.current = emptySlot(key);
      setPhotos([]);
    }
    slotRef.current.key = key;
    if (!key) return;
    void enqueue(async (slot) => {
      const raw = await loadNoteDraft(key, () =>
        problemRef.current(PHOTO_UNREAD)
      );
      const stored = raw
        ? draftToPhotos(
            (
              JSON.parse(raw) as {
                photos?: Parameters<typeof draftToPhotos>[0];
              }
            ).photos
          ).flatMap(({ id, src }) =>
            src ? [{ id, dataUrl: src, file: toFile(src, id) }] : []
          )
        : [];
      const added = slot.items.filter(
        (item) => !stored.some(({ id }) => id === item.id)
      );
      slot.items = [...stored, ...added].slice(0, MAX_NOTE_PHOTOS);
      show(slot);
      if (added.length > 0) await keep(slot);
    });
  }, [key, enqueue, keep, show]);

  const add = useCallback(
    (file: File) =>
      enqueue(async (slot) => {
        if (slot.items.length >= MAX_NOTE_PHOTOS) {
          problemRef.current(PHOTO_FULL);
          return;
        }
        const small = await shrink(file);
        const dataUrl = await blobToDataUrl(small).catch(() => null);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        slot.items = [...slot.items, { id, file: small, dataUrl }];
        show(slot);
        await keep(slot);
      }),
    [enqueue, keep, show]
  );

  /** 학생이 뺄 때, 그리고 서버가 제출을 받았다고 확인된 뒤에 부른다. */
  const removeAll = useCallback(
    () =>
      enqueue(async (slot) => {
        slot.items = [];
        show(slot);
        await keep(slot);
      }),
    [enqueue, keep, show]
  );

  /** 줄이거나 읽는 중인 사진까지 끝난 뒤의 목록. 제출은 이것을 쓴다. */
  const read = useCallback(async () => {
    const slot = slotRef.current;
    await slot.queue;
    return slot.items.map((item) => item.file);
  }, []);

  return { photos, add, removeAll, read };
}
