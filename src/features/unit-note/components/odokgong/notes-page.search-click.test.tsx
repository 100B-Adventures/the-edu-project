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

describe('NotesPage 클릭 대상(D-c)', () => {
  it('T-NOTE-CLICK-1 검색 버튼을 누르면 결과 영역으로 초점이 옮겨 가고 단원 카드는 링크다', async () => {
    const user = userEvent.setup();
    Element.prototype.scrollIntoView = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NotesPage />
      </QueryClientProvider>
    );

    await user.click(screen.getByRole('button', { name: '검색' }));

    expect(screen.getByTestId('notes-results')).toHaveFocus();
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).toMatch(
        /^\/dashboard\/student\/unit-notes\/\d+$/
      );
    }
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0);
  });
});
