import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NotesPage } from './notes-page';

const node = (id: number, subject: string, depth: number, pageCount: number) => ({
  nodeId: id,
  subject,
  depth,
  pageCount,
  name: `단원 ${id}`,
  parentId: null,
  children: [],
  updatedAt: '2026-11-29T10:00:00',
});

vi.mock('@/shared/components/ui', async (orig) => ({
  ...(await orig<object>()),
  // 아이콘 svg 를 jsdom 이 못 읽어 입력 틀만 같게 대체: 버튼은 onSearch(value) 를 부른다.
  SearchInput: ({
    value,
    onChange,
    onSearch,
  }: {
    value: string;
    onChange: (v: string) => void;
    onSearch: (v: string) => void;
  }) => (
    <div>
      <input
        aria-label="단원 검색"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        aria-label="검색"
        onClick={() => onSearch(value)}
      />
    </div>
  ),
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({
    data: {
      nodes: [
        node(1, 'MIDDLE_MATH', 1, 1),
        node(2, 'CALCULUS_1', 1, 0),
        node(3, 'AI_MATH', 1, 0),
      ],
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('./note-upload-button', () => ({ NoteUploadButton: () => null }));
vi.mock('./problem-import-dialog', () => ({ ProblemImportDialog: () => null }));
vi.mock('./unit-notes-below', () => ({
  UnitNotesBelow: ({
    nodeId,
    writeSignal,
  }: {
    nodeId: number;
    writeSignal: number;
  }) => (
    <div data-testid="below-stub">
      {nodeId}:{writeSignal}
    </div>
  ),
}));

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotesPage />
    </QueryClientProvider>
  );

describe('NotesPage 클릭 대상(D-c)', () => {
  it('T-NOTE-CLICK-1 검색 버튼을 누르면 결과 영역으로 초점이 옮겨 간다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: '검색' }));
    expect(screen.getByTestId('notes-results')).toHaveFocus();
  });

  it('T-NOTE-CLICK-2 단원 카드를 누르면 아래 패널이 열리고 그 패널로 스크롤·초점이 간다', async () => {
    const user = userEvent.setup();
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPage();
    await user.click(screen.getByRole('button', { name: /노트 열기$/ }));
    expect(screen.getByTestId('below-stub')).toBeInTheDocument();
    expect(scroll).toHaveBeenCalled();
    expect(screen.getByTestId('notes-below')).toHaveFocus();
  });

  it('T-NOTE-CLICK-3 헤더 개념노트 쓰기는 고른 단원이 없어도 첫 단원을 열고 쓰기 신호를 올린다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    renderPage();
    await user.click(screen.getByRole('button', { name: '개념노트 쓰기' }));
    expect(screen.getByTestId('below-stub').textContent).toMatch(/:1$/);
  });
});
