import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NotesPage } from './notes-page';

const node = (
  id: number,
  subject: string,
  depth: number,
  pageCount: number
) => ({
  nodeId: id,
  subject,
  depth,
  pageCount,
  name: `단원 ${id}`,
  parentId: null,
  children: [],
  updatedAt: '2026-11-29T10:00:00',
});

vi.mock('./program-task-strip', () => ({ ProgramTaskStrip: () => null }));
vi.mock('@/shared/components/ui', async (orig) => ({
  ...(await orig<object>()),
  SearchInput: () => <input aria-label="단원 검색" />,
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useAppendUnitNotePages: () => ({ isPending: false, mutateAsync: vi.fn() }),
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

describe('NotesPage 과목 칩', () => {
  it('T-NOTE-SUBJ-1 과목 칩에 서버 코드 대신 한글 과목명을 쓴다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NotesPage />
      </QueryClientProvider>
    );

    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent ?? '');
    expect(tabs.join(' ')).not.toMatch(/[A-Z]{2,}_?[A-Z0-9_]*/);
    expect(tabs.some((t) => t.startsWith('중학 수학'))).toBe(true);
    expect(tabs.some((t) => t.startsWith('미적분Ⅰ'))).toBe(true);
    expect(tabs.some((t) => t.startsWith('인공지능 수학'))).toBe(true);
  });
});
