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
      totalPages: 0,
      nodes: [],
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

describe('노트 상세 빈 상태(FDD §20.4.18 NV8)', () => {
  it('T-ELM-NV8 노트가 없으면 "노트를 찾을 수 없어요" 와 내 노트 버튼을 보인다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.getByText('노트를 찾을 수 없어요')).toBeTruthy();
    expect(screen.getByRole('link', { name: '내 노트' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes'
    );
  });
});
