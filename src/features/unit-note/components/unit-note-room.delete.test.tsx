import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { UnitNoteRoom } from './unit-note-room';

const mocks = vi.hoisted(() => ({
  isMvpHShellEnabled: vi.fn(() => false),
  useUnitNoteDetailQuery: vi.fn(),
  deletePage: vi.fn(() => new Promise<void>(() => undefined)),
}));

vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: mocks.isMvpHShellEnabled,
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteLibraryQuery: () => ({
    data: {
      totalPages: 1,
      nodes: [
        {
          nodeId: 12,
          parentId: null,
          subject: 'MATH',
          unit: '지수',
          displayName: '지수',
          depth: 1,
          pageCount: 1,
          penPageCount: 1,
          uploadPageCount: 0,
          teachingNoteCount: 0,
          relatedProblemCount: 0,
          masteryScore: 70,
          hintFreeSolveCount: 3,
          leafLevel: 'LIT',
          lastPageAt: null,
          openPins: 0,
          coverPage: null,
        },
      ],
      detail: null,
    },
    isPending: false,
    isError: false,
  }),
  useUnitNoteDetailQuery: (nodeId: number) => {
    mocks.useUnitNoteDetailQuery(nodeId);
    return {
      data: {
        totalPages: 1,
        nodes: [],
        detail: {
          nodeId: 12,
          pages: [
            {
              pageId: 91,
              versionId: 930051,
              position: 1,
              source: 'PEN',
              fileName: '지수 필기.png',
              mimeType: 'image/png',
              sizeBytes: 1024,
              viewUrl: null,
              cover: false,
              hiddenByStudent: false,
              teacherId: null,
              teacherMemo: null,
              createdAt: '2026-11-29T00:00:00',
            },
          ],
          teachingLayers: [],
          relatedProblems: [],
        },
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    };
  },
  useAppendUnitNotePages: () => ({ mutateAsync: vi.fn() }),
  useDeleteUnitNotePage: () => ({
    mutate: mocks.deletePage,
    mutateAsync: mocks.deletePage,
  }),
  useUpdateUnitNotePage: () => ({ mutate: vi.fn() }),
}));

describe('개념노트 쪽 삭제 연속 누름', () => {
  it('T-ROOM-DEL-1 요청 중에는 다시 눌리지 않는다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UnitNoteRoom rootNodeId={12} />);
    const button = screen.getByRole('button', { name: '삭제' });
    await user.click(button);
    await user.click(button);
    expect(mocks.deletePage).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
  });

  it('T-ROOM-DEL-3 요청이 실패하면 다시 눌린다', async () => {
    const user = userEvent.setup();
    mocks.deletePage.mockClear();
    mocks.deletePage.mockRejectedValueOnce(new Error('x'));
    renderWithProviders(<UnitNoteRoom rootNodeId={12} />);
    const button = screen.getByRole('button', { name: '삭제' });
    await user.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    expect(mocks.deletePage).toHaveBeenCalledTimes(2);
  });
});
