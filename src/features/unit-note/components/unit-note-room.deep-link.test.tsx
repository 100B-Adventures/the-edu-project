import StudentUnitNoteRoomPage from '@/app/(private)/dashboard/student/unit-notes/[nodeId]/page';
import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UnitNoteRoom } from './unit-note-room';

const mocks = vi.hoisted(() => ({
  isMvpHShellEnabled: vi.fn(() => false),
  useUnitNoteDetailQuery: vi.fn(),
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
  useDeleteUnitNotePage: () => ({ mutate: vi.fn() }),
  useUpdateUnitNotePage: () => ({ mutate: vi.fn() }),
}));

describe('FR50 legacy 단권화 노트 선택 페이지 deep link', () => {
  beforeEach(() => {
    mocks.isMvpHShellEnabled.mockReturnValue(false);
    mocks.useUnitNoteDetailQuery.mockClear();
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it('FR50-LINK-1 양의 pageId를 legacy 방에 전달하고 shell ON 뷰는 바꾸지 않는다', async () => {
    const legacyPage = await StudentUnitNoteRoomPage({
      params: Promise.resolve({ nodeId: '12' }),
      searchParams: Promise.resolve({ pageId: '91' }),
    });

    expect(legacyPage).toMatchObject({
      props: { rootNodeId: 12, selectedPageId: 91 },
    });

    mocks.isMvpHShellEnabled.mockReturnValue(true);
    const shellPage = await StudentUnitNoteRoomPage({
      params: Promise.resolve({ nodeId: '12' }),
      searchParams: Promise.resolve({ pageId: '91' }),
    });

    expect(shellPage).toMatchObject({ props: { nodeId: 12 } });
    expect(shellPage.props).not.toHaveProperty('pageId');
  });

  it('FR50-LINK-2 현재 node 응답에 있는 page만 선택 표시하고 스크롤한다', async () => {
    renderWithProviders(
      <UnitNoteRoom
        rootNodeId={12}
        selectedPageId={91}
      />
    );

    const selectedPage = await screen.findByTestId('unit-note-page-91');
    expect(selectedPage).toHaveAttribute('aria-current', 'page');
    expect(mocks.useUnitNoteDetailQuery).toHaveBeenCalledWith(12);
    await waitFor(() =>
      expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      })
    );
  });

  it('FR50-LINK-3 없는 pageId와 잘못된 query는 기존 방 fallback을 유지한다', async () => {
    const invalidPage = await StudentUnitNoteRoomPage({
      params: Promise.resolve({ nodeId: '12' }),
      searchParams: Promise.resolve({ pageId: '-91' }),
    });
    expect(invalidPage).toMatchObject({
      props: { rootNodeId: 12, selectedPageId: undefined },
    });

    renderWithProviders(
      <UnitNoteRoom
        rootNodeId={12}
        selectedPageId={999}
      />
    );

    expect(await screen.findByTestId('unit-note-page-91')).not.toHaveAttribute(
      'aria-current'
    );
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});
