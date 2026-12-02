import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

vi.mock('./note-ai-comment', () => ({
  NoteAiComment: () => null,
  useAiCommentCount: () => 0,
}));
vi.mock('./linked-concepts', () => ({ LinkedConcepts: () => null }));
vi.mock('./latest-version', () => ({ LatestVersion: () => null }));
vi.mock('./material-panel', () => ({ MaterialPanel: () => null }));
vi.mock(
  '@/features/unit-note/hooks/use-unit-note-query',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/hooks/use-unit-note-query')
    >()),
    useUnitNoteDetailQuery: () => ({
      data: {
        totalPages: 1,
        nodes: [
          { nodeId: 15, displayName: '다른 단원' },
          { nodeId: 16, displayName: '수와 식' },
        ],
        detail: {
          nodeId: 16,
          pages: [],
          teachingLayers: [],
          relatedProblems: [{ wrongAnswerId: 77 }],
        },
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    }),
  })
);
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({ data: [] }),
  useNotePinMutations: () => ({
    add: { mutate: vi.fn() },
    update: { mutate: vi.fn() },
  }),
}));
vi.mock('../../hooks/use-student-note-detail', () => ({
  useStudentNoteDetailQuery: () => ({ data: undefined }),
}));

describe('NoteViewer 이 개념으로 풀기(쪽 없음)', () => {
  it('대조표 #19 쪽이 없어도 연결 문제가 있으면 이 개념으로 풀기가 풀이 복습으로 간다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const link = screen.getByTestId('note-solve-concept');
    expect(link).toHaveAttribute('href', expect.stringContaining('77'));
  });
});
