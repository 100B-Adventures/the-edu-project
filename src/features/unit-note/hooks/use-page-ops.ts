'use client';

import { useEffect, useRef, useState } from 'react';

import {
  type UnitNoteLibrary,
  type UnitNotePage,
  repository,
  unitNoteKeys,
} from '@/entities/unit-note';
import {
  serializeInkDocument,
  useDrawingUpload,
} from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { useQueryClient } from '@tanstack/react-query';

import { type AddWhere, canAdd, insertPosition } from '../lib/page-ops';

const PAPER = { w: 1200, h: 1600 };
const UNDO_MS = 7000;

/**
 * 노트 쪽 추가·옮기기·지우기(시안 v3.1.10 부품 4). 서버는 이미 쪽 추가(POST), 자리 바꾸기(PATCH position),
 * 지우기(DELETE)를 갖고 있어 스키마 변경이 없다. 지우기 되돌리기는 서버에 복원이 없어, 지운 쪽의 그림·필기를 다시 올려 같은 자리에 새로 넣는다.
 */
export const usePageOps = (
  nodeId: number,
  pages: UnitNotePage[],
  index: number,
  goTo: (index: number) => void
) => {
  const queryClient = useQueryClient();
  const drawingUpload = useDrawingUpload('UNIT_NOTE_PAGE');
  const [busy, setBusy] = useState(false);
  const total = pages.length;

  const done = (library: UnitNoteLibrary) => {
    queryClient.setQueryData(unitNoteKeys.detail(nodeId), library);
    void queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
  };

  const run = async (job: () => Promise<void>, failText: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } catch {
      showBottomToast(failText);
    } finally {
      setBusy(false);
    }
  };

  const moveTo = async (pageId: number, position: number) => {
    const library = await repository.updatePage(nodeId, pageId, { position });
    done(library);
    return library;
  };

  // 대기 중 삭제를 먼저 보낸 뒤의 쪽 수(서버 기준)다. 그 앞 쪽 수로 자리를 계산하면 지운 쪽이 되살아나고 번호가 어긋난다.
  const pagesNow = () =>
    queryClient.getQueryData<UnitNoteLibrary>(unitNoteKeys.detail(nodeId))
      ?.detail?.pages ?? pages;

  const addBlank = (where: AddWhere, at = index) =>
    run(async () => {
      if (!(await commitPending())) return;
      const count = pagesNow().length;
      if (!canAdd(count)) return;
      const position = insertPosition(where, at, count);
      const uploaded = await drawingUpload.uploadDrawingAsync({
        strokes: [],
        photos: [],
        paper: PAPER,
        urls: undefined,
        blank: true,
      });
      let library = await repository.appendPages(nodeId, {
        pages: [
          {
            source: 'PEN',
            mediaId: uploaded.mediaId,
            cover: false,
            handwriting: serializeInkDocument({
              text: '',
              strokes: [],
              photos: [],
              paper: PAPER,
            }),
          },
        ],
      });
      done(library);
      const created = library.detail?.pages.at(-1);
      if (created && position <= count) {
        library = await moveTo(created.pageId, position);
      }
      goTo(position - 1);
      showBottomToast(`${position}쪽을 새로 넣었어요`, { aboveTools: true });
    }, '쪽을 넣지 못했어요. 다시 시도해 주세요.');

  const move = (from: number, to: number) =>
    run(async () => {
      if (!(await commitPending())) return;
      const current = pagesNow();
      const page = current[from];
      if (!page || to < 0 || to >= current.length) return;
      await moveTo(page.pageId, to + 1);
      goTo(to);
      showBottomToast(`${to + 1}쪽 자리로 옮겼어요`, { aboveTools: true });
    }, '쪽을 옮기지 못했어요. 다시 시도해 주세요.');

  /**
   * 지우기는 바로 서버에 보내지 않는다. 화면에서 먼저 빼고 되돌리기 시간(UNDO_MS) 동안 기다린 뒤 보낸다.
   * 되돌리기를 누르면 보내지 않고 화면만 되돌린다(서버에 복원 API 가 없고, 지운 쪽 그림을 다시 받아 올리면
   * 저장소 CORS 에 막힌다). 이 화면을 떠나면 기다리지 않고 곧바로 보낸다.
   */
  const pending = useRef<{
    page: UnitNotePage;
    prev: UnitNoteLibrary;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  /** 대기 중 삭제를 보낸다. 보낼 것이 없거나 보냈으면 true, 실패해 화면을 되돌렸으면 false(뒤 작업은 멈춘다). */
  const commitPending = async (): Promise<boolean> => {
    const entry = pending.current;
    if (!entry) return true;
    pending.current = null;
    clearTimeout(entry.timer);
    try {
      done(await repository.deletePage(nodeId, entry.page.pageId));
      return true;
    } catch {
      queryClient.setQueryData(unitNoteKeys.detail(nodeId), entry.prev);
      showBottomToast('쪽을 지우지 못했어요. 다시 시도해 주세요.');
      return false;
    }
  };
  const flush = useRef(commitPending);
  flush.current = commitPending;
  useEffect(() => () => void flush.current(), []);
  // 새로고침·탭 닫기: 7초 안이라도 대기 중 삭제를 잃지 않게, 브라우저가 끝까지 보내 주는 keepalive 요청으로 보낸다(응답은 기다리지 않는다).
  useEffect(() => {
    const onHide = () => {
      const entry = pending.current;
      if (!entry) return;
      pending.current = null;
      clearTimeout(entry.timer);
      void repository
        .deletePage(nodeId, entry.page.pageId, { keepalive: true })
        .catch(() => undefined);
    };
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [nodeId]);

  const remove = async (at: number) => {
    const page = pages[at];
    if (!page || total <= 1) return;
    if (!(await commitPending())) return;
    const prev = queryClient.getQueryData<UnitNoteLibrary>(
      unitNoteKeys.detail(nodeId)
    );
    if (!prev?.detail) return;
    queryClient.setQueryData<UnitNoteLibrary>(unitNoteKeys.detail(nodeId), {
      ...prev,
      detail: {
        ...prev.detail,
        pages: prev.detail.pages.filter(
          (entry) => entry.pageId !== page.pageId
        ),
      },
    });
    pending.current = {
      page,
      prev,
      timer: setTimeout(() => void flush.current(), UNDO_MS),
    };
    // 보던 쪽을 지키며 지운다(시안 note-view.html delAt): 앞쪽을 지우면 한 칸 당기고, 뒤쪽을 지우면 그대로.
    goTo(at < index ? index - 1 : at === index ? Math.min(at, total - 2) : index);
    showBottomToast(`${at + 1}쪽을 지웠어요`, {
      aboveTools: true,
      action: {
        label: '되돌리기',
        testId: 'note-page-undo-delete',
        onClick: () => {
          const entry = pending.current;
          if (!entry || entry.page.pageId !== page.pageId) return;
          clearTimeout(entry.timer);
          pending.current = null;
          queryClient.setQueryData(unitNoteKeys.detail(nodeId), entry.prev);
          goTo(index);
        },
      },
    });
  };

  return { busy, total, addBlank, move, remove };
};
