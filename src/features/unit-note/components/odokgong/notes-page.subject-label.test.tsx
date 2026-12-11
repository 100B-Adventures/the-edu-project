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
// 첫 폴더의 펼친 칸이 처음부터 열리므로 이 시험(과목 칩 이름)과 무관한 아래 패널은 비운다.
vi.mock('./unit-notes-below', () => ({ UnitNotesBelow: () => null }));
vi.mock('@/shared/components/ui', async (orig) => ({
  ...(await orig<object>()),
  SearchInput: () => <input aria-label="단원 검색" />,
}));

vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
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
