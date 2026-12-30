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
import { withTimeout } from '@/shared/lib/with-timeout';

export const MAX_NOTE_PHOTOS = 6;
/**
 * 긴 변 상한. 노트 사진의 1600px 로는 6장이 보관 상한(전체 8MB)을 넘는다. 제출 그림은 가로 728px 라
 * 9:16 세로 사진도 모자라지 않는 값이다.
 */
const PHOTO_MAX_EDGE = 1300;
/** 사진 풀기·줄이기가 답하지 않아도 제출이 끝없이 기다리지 않게 한다. */
const DECODE_TIMEOUT_MS = 15_000;
/** 제출이 사진 준비를 기다리는 상한. 초안 읽기 상한(4초)과 같다. */
const READY_TIMEOUT_MS = 4_000;

export const PHOTO_NOT_KEPT =
  '사진을 이 기기에 남기지 못했어요. 새로고침하면 사라져요.';
export const PHOTO_NOT_REMOVED =
  '이 기기에 남긴 사진을 지우지 못했어요. 새로고침하면 뺀 사진이 다시 보일 수 있어요.';
export const PHOTO_UNREAD =
  '이 기기에 남긴 사진을 읽지 못했어요. 새로고침해 다시 확인해 주세요.';
export const PHOTO_UNREAD_SUBMIT =
  '이 기기에 남긴 사진을 읽지 못해 이번 제출에는 들어가지 않아요. 새로고침해 다시 읽거나, 그대로 내려면 제출을 한 번 더 눌러 주세요.';
export const PHOTO_NOT_READY =
  '사진을 아직 준비하는 중이에요. 잠시 뒤 제출을 다시 눌러 주세요.';
export const PHOTO_FULL = `종이 노트 사진은 ${MAX_NOTE_PHOTOS}장까지 함께 낼 수 있어요.`;

type NotePhoto = { id: string; file: File; dataUrl: string | null };

/**
 * 보관 칸 하나(계정·일차). 늦게 끝난 일이 다른 칸에 쓰지 않게 목록과 순서를 칸마다 따로 쥔다.
 * queue 는 목록을 만드는 일, writes 는 기기에 쓰는 일이다. 제출은 쓰기를 기다리지 않는다.
 */
type Slot = {
  key?: string;
  items: NotePhoto[];
  /** items 가 바뀔 때만 새로 만든다. 제출 재시도는 같은 배열이어야 올려 둔 그림을 다시 쓴다. */
  files: File[];
  /** 보관분을 못 읽었다. warned 는 제출 전에 한 번 알렸는지다. */
  unread?: boolean;
  warned?: boolean;
  /** 저장된 값 자체가 깨졌다. 학생이 지우기 전에는 덮지 않는다. */
  corrupt?: boolean;
  queue: Promise<void>;
  writes: Promise<void>;
};
const emptySlot = (key?: string): Slot => ({
  key,
  items: [],
  files: [],
  queue: Promise.resolve(),
  writes: Promise.resolve(),
});

const setItems = (slot: Slot, items: NotePhoto[]) => {
  slot.items = items;
  slot.files = items.map((item) => item.file);
};

const toFile = (dataUrl: string, id: string) => {
  const [head = '', body = ''] = dataUrl.split(',');
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const type = /^data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg';
  return new File([bytes], `${id}.jpg`, { type });
};

/** 6장이 보관 상한에 들어가게 줄인다. 못 줄이는 형식은 원본 그대로 둔다. */
const shrink = async (file: File) => {
  try {
    const { blob } = await withTimeout(
      shrinkInkPhoto(file, PHOTO_MAX_EDGE),
      DECODE_TIMEOUT_MS,
      'shrink timeout'
    );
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
    if (slot === slotRef.current) setPhotos(slot.files);
  }, []);

  /** 목록을 바꾸는 일을 차례로 돌린다. 돌려주는 약속은 기기에 쓰기까지 끝난 때다. */
  const enqueue = useCallback((job: (slot: Slot) => Promise<void> | void) => {
    const slot = slotRef.current;
    slot.queue = slot.queue
      .then(() => job(slot))
      .catch(() => problemRef.current(PHOTO_NOT_KEPT));
    return slot.queue.then(() => slot.writes);
  }, []);

  const keep = useCallback(async ({ key, items, corrupt }: Slot) => {
    if (!key) return;
    if (corrupt) {
      if (items.length > 0) problemRef.current(PHOTO_NOT_KEPT);
      return;
    }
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

  const save = useCallback(
    (slot: Slot) => {
      slot.writes = slot.writes
        .then(() => keep(slot))
        .catch(() => problemRef.current(PHOTO_NOT_KEPT));
    },
    [keep]
  );

  useEffect(() => {
    if (slotRef.current.key && slotRef.current.key !== key) {
      slotRef.current = emptySlot(key);
      setPhotos([]);
    }
    slotRef.current.key = key;
    if (!key) return;
    void enqueue(async (slot) => {
      const raw = await loadNoteDraft(key, () => {
        slot.unread = true;
        problemRef.current(PHOTO_UNREAD);
      });
      let stored: NotePhoto[] = [];
      try {
        stored = raw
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
      } catch {
        slot.unread = true;
        slot.corrupt = true;
        problemRef.current(PHOTO_UNREAD);
      }
      const added = slot.items.filter(
        (item) => !stored.some(({ id }) => id === item.id)
      );
      const merged = [...stored, ...added];
      if (merged.length > MAX_NOTE_PHOTOS) problemRef.current(PHOTO_FULL);
      setItems(slot, merged.slice(0, MAX_NOTE_PHOTOS));
      show(slot);
      if (added.length > 0) save(slot);
    });
  }, [key, enqueue, save, show]);

  const add = useCallback(
    (file: File) =>
      enqueue(async (slot) => {
        if (slot.items.length >= MAX_NOTE_PHOTOS) {
          problemRef.current(PHOTO_FULL);
          return;
        }
        const small = await shrink(file);
        const dataUrl = await withTimeout(
          blobToDataUrl(small),
          DECODE_TIMEOUT_MS,
          'read timeout'
        ).catch(() => null);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        setItems(slot, [...slot.items, { id, file: small, dataUrl }]);
        show(slot);
        save(slot);
      }),
    [enqueue, save, show]
  );

  /** 학생이 '사진 빼기'를 눌렀을 때. */
  const removeAll = useCallback(
    () =>
      enqueue((slot) => {
        // 학생이 지우는 것이므로 깨진 저장 값도 함께 치운다.
        if (slot.corrupt) {
          slot.corrupt = false;
          slot.unread = false;
          slot.warned = false;
        }
        setItems(slot, []);
        show(slot);
        save(slot);
      }),
    [enqueue, save, show]
  );

  /**
   * 제출에 쓸 목록. 줄이거나 읽는 중인 사진을 상한 안에서 기다리고, 넘으면 던진다(빼고 내지 않게).
   * warn 은 보관분을 못 읽은 채 처음 내려 할 때 참이다. removeSent 는 서버가 받았다고 확인된 뒤에 부르며
   * 낸 사진만 지우고, 그 사이 붙인 사진 수를 돌려준다.
   */
  const read = useCallback(async () => {
    const slot = slotRef.current;
    await withTimeout(slot.queue, READY_TIMEOUT_MS, PHOTO_NOT_READY);
    const warn = Boolean(slot.unread && !slot.warned);
    slot.warned = slot.unread;
    const sent = slot.items;
    return {
      files: slot.files,
      warn,
      removeSent: async () => {
        await slot.queue;
        setItems(
          slot,
          slot.items.filter((item) => !sent.includes(item))
        );
        show(slot);
        // 못 읽은 칸은 저장소가 쓰기·지우기를 거절한다. 그 안의 옛 사진은 낸 것이 아니라 남긴다.
        if (!slot.unread) save(slot);
        return slot.items.length;
      },
    };
  }, [save, show]);

  return { photos, add, removeAll, read };
}
