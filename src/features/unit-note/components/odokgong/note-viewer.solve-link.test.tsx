import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

// AI 핀 상태·말풍선은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('./note-ai-state', () => ({ useAiPinState: () => null }));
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

describe('NoteViewer 쪽 없음', () => {
  it('쪽이 없으면 "이 개념으로 풀기"를 두지 않는다(시안 v3.1.9 에 없음, 회장 12-07)', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.queryByTestId('note-solve-concept')).toBeNull();
  });
});
