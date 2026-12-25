import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { UnitNotesBelow } from './unit-notes-below';

vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byNode: (nodeId: number) => ['solution-note', nodeId] },
  solutionNoteRepository: {
    getHistoryByNode: vi.fn().mockResolvedValue({ items: [] }),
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
          {
            pageId: 91,
            versionId: null,
            position: 1,
            viewUrl: null,
            createdAt: null,
          },
        ],
      },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

describe('S10 선택한 단원 노트 칸', () => {
  it('S10-5 개념노트 카드에는 시안에 없는 더보기 메뉴(개념 후보·새 판·판 선택·익명 공개)와 옛 편집기가 없다', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onWrite={vi.fn()}
        onOpenImport={vi.fn()}
      />
    );
    expect(await screen.findByTestId('note-write-link')).toHaveTextContent(
      '개념노트 더하기'
    );
    expect(screen.queryByRole('button', { name: '1쪽 더보기' })).toBeNull();
    expect(screen.queryByText('개념 후보 확인')).toBeNull();
    expect(screen.queryByText('이 페이지에 다시 쓰기')).toBeNull();
    expect(screen.queryByText('판 선택·AI 코멘트')).toBeNull();
    expect(screen.queryByText('이 개념노트 익명 공개')).toBeNull();
    expect(screen.queryByTestId('unit-note-editor-props')).toBeNull();
    expect(screen.queryByTestId('note-write-anchor')).toBeNull();
  });
});

describe('D-c 개념노트 추가 칸', () => {
  it('T-BELOW-ADD-1 쪽이 있어도 개념노트 추가는 이미 있는 쪽이 아니라 새 노트 쓰기 화면(pageId 없음)으로 가는 링크다', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onWrite={vi.fn()}
        onOpenImport={vi.fn()}
      />
    );
    expect(
      await screen.findByRole('link', { name: '지수 개념노트 더하기' })
    ).toHaveAttribute('href', '/dashboard/student/unit-notes/12/write');
  });

  it('T-BELOW-ADD-2 거절: onWrite 가 없으면 개념노트 추가 칸을 그리지 않는다', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onOpenImport={vi.fn()}
      />
    );
    await screen.findByTestId('unit-heading');
    expect(
      screen.queryByRole('link', { name: '지수 개념노트 더하기' })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: '지수 개념노트 더하기' })
    ).toBeNull();
  });
});

describe('S10 펼친 칸 배치(시안 notes.html:166)', () => {
  it('T-BELOW-LAYOUT-1 개념노트 카드는 그 쪽의 노트 보기로 가고, 쓰기 칸은 쪽이 있으면 닫혀 있다', async () => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        onWrite={vi.fn()}
        onOpenImport={vi.fn()}
      />
    );
    expect(
      await screen.findByRole('link', { name: '지수 개념노트 열기' })
    ).toHaveAttribute('href', '/dashboard/student/unit-notes/12?pageId=91');
    expect(screen.queryByTestId('unit-note-editor-props')).toBeNull();
    expect(screen.getByTestId('unit-concept-col')).toBeInTheDocument();
    expect(screen.getByTestId('unit-solution-col')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '지수 풀이 올리기' })
    ).toBeInTheDocument();
  });
});
