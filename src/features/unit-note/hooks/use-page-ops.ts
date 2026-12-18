'use client';

import { useState } from 'react';

import {
  type UnitNoteLibrary,
  type UnitNotePage,
  repository,
  unitNoteKeys,
} from '@/entities/unit-note';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import {
  serializeInkDocument,
  useDrawingUpload,
} from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { useQueryClient } from '@tanstack/react-query';

import { type AddWhere, canAdd, insertPosition } from '../lib/page-ops';

const PAPER = { w: 1200, h: 1600 };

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

  const addBlank = (where: AddWhere, at = index) =>
    run(async () => {
      if (!canAdd(total)) return;
      const position = insertPosition(where, at, total);
      const uploaded = await drawingUpload.uploadDrawingAsync({
        strokes: [],
        photos: [],
        paper: PAPER,
        urls: undefined,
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
      if (created && position <= total) {
        library = await moveTo(created.pageId, position);
      }
      goTo(position - 1);
      showBottomToast(`${position}쪽을 새로 넣었어요`);
    }, '쪽을 넣지 못했어요. 다시 시도해 주세요.');

  const move = (from: number, to: number) =>
    run(async () => {
      const page = pages[from];
      if (!page || to < 0 || to >= total) return;
      await moveTo(page.pageId, to + 1);
      goTo(to);
      showBottomToast(`${to + 1}쪽 자리로 옮겼어요`);
    }, '쪽을 옮기지 못했어요. 다시 시도해 주세요.');

  const restore = async (page: UnitNotePage, position: number) => {
    // 서버에 복원이 없어 지운 쪽의 그림과 필기를 다시 올려 같은 자리에 넣는다.
    const blob = page.viewUrl ? await (await fetch(page.viewUrl)).blob() : null;
    if (!blob) throw new Error('no image');
    const uploaded = await repository.uploadPageFile(
      new File([blob], page.fileName ?? 'page.png', {
        type: blob.type || page.mimeType || 'image/png',
      })
    );
    let handwriting: string | undefined;
    try {
      const versions = await collaborationApi.versions(page.pageId);
      handwriting = versions[versions.length - 1]?.handwriting ?? undefined;
    } catch {
      handwriting = undefined;
    }
    const library = await repository.appendPages(nodeId, {
      pages: [
        {
          source: page.source === 'PEN' ? 'PEN' : 'UPLOAD',
          mediaId: uploaded.mediaId,
          cover: false,
          handwriting,
        },
      ],
    });
    done(library);
    const created = library.detail?.pages.at(-1);
    if (created) await moveTo(created.pageId, position);
    goTo(position - 1);
  };

  const remove = (at: number) =>
    run(async () => {
      const page = pages[at];
      if (!page || total <= 1) return;
      const library = await repository.deletePage(nodeId, page.pageId);
      done(library);
      goTo(Math.min(at, total - 2));
      showBottomToast(`${at + 1}쪽을 지웠어요`, {
        action: {
          label: '되돌리기',
          testId: 'note-page-undo-delete',
          onClick: () =>
            void run(
              () => restore(page, at + 1),
              '쪽을 되돌리지 못했어요. 다시 시도해 주세요.'
            ),
        },
      });
    }, '쪽을 지우지 못했어요. 다시 시도해 주세요.');

  return { busy, total, addBlank, move, remove };
};
