import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { UnitNotesBelow } from './unit-notes-below';

vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byNode: (nodeId: number) => ['solution-note', nodeId] },
  solutionNoteRepository: {
    getHistoryByNode: vi.fn().mockResolvedValue({ items: [] }),
  },
}));

vi.mock('@/entities/unit-note', () => ({
  repository: {
    getVersions: vi.fn().mockResolvedValue([
      { id: 930050, versionNo: 1 },
      { id: 930051, versionNo: 2 },
    ]),
  },
}));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: (props: Record<string, number>) => (
    <div data-testid="concept-note-comment-props">{JSON.stringify(props)}</div>
  ),
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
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

vi.mock('../unit-note-editor', () => ({
  UnitNoteEditor: (props: {
    nodeId: number;
    displayName: string;
    nextPageNumber: number;
  }) => <div data-testid="unit-note-editor-props">{JSON.stringify(props)}</div>,
}));

describe('S10 선택한 단원 첫 노트 작성', () => {
  it('S10-5 실제 선택 페이지를 개념 후보 확인 경로와 편집기에 전달한다', async () => {
    HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
    HTMLElement.prototype.setPointerCapture = vi.fn();
    HTMLElement.prototype.releasePointerCapture = vi.fn();
    HTMLElement.prototype.scrollIntoView = vi.fn();

    const user = userEvent.setup();
    renderWithProviders(
      <UnitNotesBelow
        nodeId={12}
        writeSignal={1}
        onOpenImport={vi.fn()}
      />
    );

    expect(
      await screen.findByTestId('unit-note-editor-props')
    ).toHaveTextContent(
      '{"nodeId":12,"displayName":"지수","nextPageNumber":2}'
    );
    // 카드 아래에는 주황 링크 대신 '더보기' 버튼 하나만 보이고(시안 notes.html:151), 기능은 메뉴에 있다.
    expect(screen.queryByRole('link', { name: '개념 후보 확인' })).toBeNull();
    await user.click(screen.getByRole('button', { name: '1쪽 더보기' }));
    expect(
      screen.getByRole('menuitem', { name: '개념 후보 확인' })
    ).toHaveAttribute('href', '/learning/keyword-map?pageId=91');
    expect(
      screen.getByRole('menuitem', { name: '이 페이지에 새 판 쓰기' })
    ).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/12/write?pageId=91'
    );
    expect(
      screen.getByRole('menuitem', { name: '이 개념노트 익명 공개' })
    ).toHaveAttribute(
      'href',
      '/community/notes/new?sourceType=UNIT_NOTE_PAGE&sourceId=91'
    );
    // 판 선택·AI 코멘트는 메뉴 항목을 눌러야 열린다(안 누르면 판 목록 요청도 없음).
    expect(
      screen.queryByRole('combobox', { name: '91번 페이지 판 선택' })
    ).toBeNull();
    await user.click(
      screen.getByRole('menuitem', { name: '판 선택·AI 코멘트' })
    );

    await user.click(
      await screen.findByRole('combobox', { name: '91번 페이지 판 선택' })
    );
    await user.click(screen.getByRole('option', { name: '2판' }));

    expect(
      screen.getByRole('link', { name: '선택한 판 개념 후보 확인' })
    ).toHaveAttribute(
      'href',
      '/learning/keyword-map?pageId=91&versionId=930051'
    );
    expect(screen.getByTestId('concept-note-comment-props')).toHaveTextContent(
      '{"pageId":91,"versionId":930051}'
    );
  });
});

describe('D-c 개념노트 추가 칸', () => {
  it('T-BELOW-ADD-1 쪽이 있으면 개념노트 추가는 마지막 쪽의 쓰기 화면으로 가는 링크다', async () => {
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
    ).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/12/write?pageId=91'
    );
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
