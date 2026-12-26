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
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useAppendUnitNotePages: () => ({ isPending: false, mutateAsync: vi.fn() }),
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
        relatedProblems: [],
      },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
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

describe('NoteViewer 제목', () => {
  it('T-D14-1 같은 nodeId 의 단원 이름을 공통 제목(h1)으로 보여 준다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const title = screen.getByRole('heading', { level: 1 });
    expect(title).toHaveTextContent('수와 식');
    expect(title).toHaveClass('font-odok-heavy');
  });
});
