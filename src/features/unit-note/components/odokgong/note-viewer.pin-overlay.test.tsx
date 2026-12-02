import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

vi.mock('./linked-concepts', () => ({ LinkedConcepts: () => null }));
vi.mock('./latest-version', () => ({ LatestVersion: () => null }));
vi.mock('./material-panel', () => ({ MaterialPanel: () => null }));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useAppendUnitNotePages: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteDetailQuery: () => ({
    data: {
      totalPages: 1,
      nodes: [{ nodeId: 16, displayName: '수와 식' }],
      detail: {
        nodeId: 16,
        pages: [{ pageId: 9, position: 1, viewUrl: 'https://img/9.png' }],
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
  useNotePins: () => ({
    data: [
      {
        id: 1,
        x: 0.24,
        y: 0.3,
        body: '극한 기호',
        status: 'OPEN',
        authorKind: 'TEACHER',
        versionNo: 1,
      },
      {
        id: 2,
        x: 0.56,
        y: 0.62,
        body: '좋아요',
        status: 'OPEN',
        authorKind: 'TEACHER',
        versionNo: 1,
      },
      {
        id: 3,
        x: 0.5,
        y: 0.5,
        body: '내 핀',
        status: 'OPEN',
        authorKind: 'STUDENT',
        versionNo: 1,
      },
    ],
  }),
  useNotePinMutations: () => ({
    add: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn() },
  }),
}));
vi.mock('../../hooks/use-student-note-detail', () => ({
  useStudentNoteDetailQuery: () => ({ data: undefined }),
}));

describe('노트 보기 그림 위 핀(시안 note-view)', () => {
  it('T-NV-PIN-1 선생님 핀만 그림 위에 번호 표식으로 서고 학생 본인 핀은 표식이 없다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const markers = screen.getAllByTestId('pin-marker');
    expect(markers).toHaveLength(2);
    expect(markers[0]?.getAttribute('data-x')).toBe('0.24');
    expect(markers[0]?.getAttribute('aria-label')).toContain('핀 1');
    expect(markers[1]?.getAttribute('aria-label')).toContain('핀 2');
  });

  it('T-NV-PIN-2 머리 칩은 "선생님 핀 2" 이고 AI 핀이 0 이라 AI 칸은 숨는다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.getByTestId('note-pin-head').textContent).toBe('선생님 핀 2');
  });
});
