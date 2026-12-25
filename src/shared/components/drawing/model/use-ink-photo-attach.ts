import { type RefObject, useCallback, useRef, useState } from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import {
  type NoteEvent,
  trackNoteEvent,
} from '@/shared/lib/analytics/note-events';
import { createId } from '@/shared/lib/create-id';

import {
  MAX_PHOTOS,
  type PaperSize,
  attachBox,
  sameBox,
} from '../lib/photo-geometry';
import type { PhotoBox, PhotoObject } from '../types';
import { PhotoUploadError, uploadInkPhoto } from './upload-ink-photo';
import type { useInkDocument } from './use-ink-document';

const UPLOADING_TOAST = 'ink-photo-uploading';

export const PHOTO_LIMIT_TOAST =
  '한 쪽에 사진은 10장까지 붙일 수 있어요. 사진을 하나 빼고 붙여 주세요';

type InkStore = ReturnType<typeof useInkDocument>;

/** 종이 칸의 크기(px). 칸이 아직 없으면 0 이라 붙이지 못한다. */
export const paperSizeOf = (el: HTMLElement | null): PaperSize => ({
  w: el?.clientWidth || 1,
  h: el?.clientHeight || 1,
});

/** 지금 화면에 보이는 종이 띠(종이 위쪽 기준 px). 스크롤로 일부만 보이면 보이는 만큼의 가운데에 붙인다. */
const visibleBand = (el: HTMLElement | null, paper: PaperSize) => {
  if (!el) return { top: 0, bottom: paper.h };
  const rect = el.getBoundingClientRect();
  const top = Math.max(0, -rect.top);
  // 아래에 붙어 있는 도구 막대가 가린 만큼은 보이는 띠가 아니다.
  const barTops = Array.from(
    document.querySelectorAll('[data-ink-bottom-bar]'),
    (bar) => bar.getBoundingClientRect()
  )
    .filter((bar) => bar.height > 0 && bar.top > rect.top)
    .map((bar) => bar.top);
  const bottom = Math.min(
    rect.height,
    Math.min(window.innerHeight, ...barTops) - rect.top
  );
  return bottom > top ? { top, bottom } : { top: 0, bottom: rect.height };
};

/**
 * 사진 붙이기·빼기(AC-85h·85l). 노트 상세·노트 쓰기가 같은 한 부품을 쓴다(FDD §11.1).
 * 올리기가 끝난 뒤에야 개체를 만들고(실패하면 장수 변화 0), 붙이면 바로 골라지며 토스트 "사진을 붙였어요".
 */
export function useInkPhotoAttach(args: {
  store: InkStore;
  /** 종이 칸(보이는 영역과 종이 크기를 재는 기준). */
  paperRef: RefObject<HTMLElement | null>;
  targetType?: 'NOTE_PHOTO' | 'SOLUTION_NOTE_PAPER';
}) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const ref = useRef(args);
  ref.current = args;

  const attach = useCallback(
    async (
      file: File,
      source?: 'camera' | 'album' | 'paste'
    ): Promise<boolean> => {
      const kind =
        source ?? (file.name.startsWith('paper-') ? 'camera' : 'album');
      if (busyRef.current) return false;
      if (ref.current.store.photos.length >= MAX_PHOTOS) {
        showBottomToast(PHOTO_LIMIT_TOAST, { aboveTools: true, photo: true });
        return false;
      }
      busyRef.current = true;
      setBusy(true);
      showBottomToast('사진 올리는 중', {
        aboveTools: true,
        photo: true,
        toastId: UPLOADING_TOAST,
        persist: true,
      });
      try {
        const uploaded = await uploadInkPhoto(file, ref.current.targetType);
        const { store, paperRef } = ref.current;
        const paper = paperSizeOf(paperRef.current);
        // 올리는 동안 다른 경로로 10장이 찼으면 붙이지 않는다.
        if (store.photos.length >= MAX_PHOTOS) {
          showBottomToast(PHOTO_LIMIT_TOAST, {
            aboveTools: true,
            photo: true,
            toastId: UPLOADING_TOAST,
          });
          return false;
        }
        const box = attachBox({
          ar: uploaded.ar,
          naturalWidth: uploaded.naturalWidth,
          paper,
          visible: visibleBand(paperRef.current, paper),
          existing: store.photos,
        });
        const photo: PhotoObject = {
          id: createId(),
          mediaId: uploaded.mediaId,
          ...box,
          ar: uploaded.ar,
          src: uploaded.src,
          bytes: uploaded.bytes,
        };
        store.addPhoto(photo);
        // 올리는 중 알림을 같은 자리에서 바꾼다(닫고 새로 띄우면 닫히는 알림이 사진 위에 겹쳐 남는다).
        showBottomToast('사진을 붙였어요', {
          aboveTools: true,
          photo: true,
          toastId: UPLOADING_TOAST,
        });
        const event: NoteEvent = {
          name: 'note_photo_add',
          count_after: store.photos.length + 1,
          source: kind,
        };
        trackNoteEvent(event);
        return true;
      } catch (error) {
        const message =
          error instanceof PhotoUploadError
            ? error.message
            : '사진을 올리지 못했어요.';
        showBottomToast(message, {
          aboveTools: true,
          photo: true,
          toastId: UPLOADING_TOAST,
          action: {
            label: '다시 시도',
            testId: 'toast-retry',
            onClick: () => void attach(file, kind),
          },
        });
        return false;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    []
  );

  /** 빼기: 그 사진만 사라지고 획은 남는다. 토스트 "사진을 뺐어요 · 되돌리기"(AC-85l). */
  const remove = useCallback((id: string) => {
    const { store } = ref.current;
    store.removePhoto(id);
    trackNoteEvent({ name: 'note_photo_edit', op: 'remove' });
    showBottomToast('사진을 뺐어요', {
      aboveTools: true,
      photo: true,
      action: {
        label: '되돌리기',
        testId: 'toast-undo',
        onClick: () => {
          // 막대의 되돌리기와 같은 한 번(마지막 기록 취소, FDD §6.1).
          ref.current.store.undo();
          trackNoteEvent({ name: 'note_photo_edit', op: 'restore' });
        },
      },
    });
  }, []);

  /** 끌기·크기·화살표가 끝난 자리를 기록 한 줄로 남긴다. 폭이 바뀌면 크기, 아니면 옮기기. */
  const patch = useCallback((id: string, after: PhotoBox) => {
    const { store } = ref.current;
    const before = store.photos.find((photo) => photo.id === id);
    if (!before || sameBox(before, after)) return;
    store.patchPhotoBox(id, after);
    trackNoteEvent({
      name: 'note_photo_edit',
      op: Math.abs(before.w - after.w) > 1e-6 ? 'resize' : 'move',
    });
  }, []);

  return { attach, remove, patch, busy };
}
