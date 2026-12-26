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
    data: undefined,
    isPending: false,
    isError: true,
    error: { response: { status: 404 } },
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

describe('없는 노트 주소(A133)', () => {
  it('T-ELM-NV9 404 면 오류 화면이 아니라 "노트를 찾을 수 없어요" 와 내 노트 버튼, 올리기 버튼은 없다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={999999} />
      </QueryClientProvider>
    );
    expect(screen.getByText('노트를 찾을 수 없어요')).toBeTruthy();
    expect(screen.getByRole('link', { name: '내 노트' })).toBeTruthy();
    // 시안 st-box: 가운데 카드에 보관함 아이콘과 진한 '내 노트' 단추(F1)
    expect(screen.getByTestId('note-not-found')).toBeTruthy();
    expect(screen.queryByText('불러오지 못했어요')).toBeNull();
    expect(screen.queryByText(/사진·PDF 올리기/)).toBeNull();
  });
});
