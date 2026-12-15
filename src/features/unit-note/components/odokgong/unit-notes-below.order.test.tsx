import { renderWithProviders } from '@/tests/utils';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { UnitNotesBelow } from './unit-notes-below';

vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byNode: (nodeId: number) => ['solution-note', nodeId] },
  solutionNoteRepository: {
    getHistoryByNode: vi.fn().mockResolvedValue({
      items: [
        {
          solutionNoteId: 7,
          submittedAt: '2026-12-01T00:00:00',
          thumbUrl: null,
          versionCount: 2,
        },
      ],
    }),
  },
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteLibraryQuery: () => ({ data: { nodes: [] } }),
  useAppendUnitNotePages: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteDetailQuery: () => ({
    data: {
      nodes: [{ nodeId: 12, displayName: '지수' }],
      detail: {
        pages: [
          { pageId: 91, position: 1, viewUrl: null, createdAt: null },
          { pageId: 95, position: 2, viewUrl: null, createdAt: null },
        ],
      },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

describe('AC-85g 펼친 단원 칸 순서와 카드 메뉴', () => {
  it('T-319-85g-ORDER 방금 쓴 노트(쪽 번호가 큰 것)가 개념노트 맨 앞에 있다', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onWrite={vi.fn()}
        onOpenImport={vi.fn()}
      />
    );
    const column = await screen.findByTestId('unit-concept-col');
    const links = within(column).getAllByRole('link', {
      name: /개념노트 .*열기/,
    });
    expect(links[0]).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/12?pageId=95'
    );
    expect(links[1]).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/12?pageId=91'
    );
  });

  it('T-319-85c-MENU 거절: 풀이노트 카드에도 ⋯ 더보기 메뉴(익명 공개)가 없다(D-159 ③)', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onWrite={vi.fn()}
        onOpenImport={vi.fn()}
      />
    );
    await screen.findByTestId('unit-solution-col');
    expect(
      await screen.findByRole('button', { name: /풀이 열기/ })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '풀이 7 더보기' })).toBeNull();
  });
});
