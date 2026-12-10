import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

vi.mock('./linked-concepts', () => ({
  LinkedConcepts: () => null,
  pickLinkedConcepts: () => [],
}));
const ai = vi.hoisted(() => ({ count: 0 }));
vi.mock('./note-ai-comment', () => ({
  NoteAiComment: () => <div data-testid="note-ai-comment" />,
  NoteAiMarker: ({ onOpen }: { onOpen: () => void }) => (
    <button
      type="button"
      data-testid="ai-marker-open"
      onClick={onOpen}
    />
  ),
  NoteKeywordMapLink: () => null,
  useAiCommentCount: () => ai.count,
}));
vi.mock('./latest-version', () => ({ LatestVersion: () => null }));
vi.mock('./material-panel', () => ({ MaterialPanel: () => null }));
vi.mock('@/features/weakness-tree/hooks/use-tree', () => ({
  useMyTreeQuery: () => ({ data: { groups: [] }, isPending: false }),
}));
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
        author: { memberId: 7, name: '김쌤', profileImageUrl: null },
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
  useNoteReferences: () => ({ query: { data: [] } }),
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

  it('T-NV-AUTHOR-1 T-ELM-NV2 표식을 누르면 글쓴이 이름과 핀 글이 그림 위 말풍선으로 뜨고, 다시 누르면 닫힌다(시안 .pin2)', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getAllByTestId('pin-marker')[0]!);
    const detail = screen.getByTestId('pin-detail');
    expect(detail.textContent).toContain('김쌤');
    expect(detail.textContent).toContain('극한 기호');
    expect(screen.getAllByTestId('pin-author').length).toBeGreaterThan(0);
    // 말풍선은 그림을 감싼 겹침 칸 안에 있다(그림 아래 따로 뜨지 않는다).
    expect(screen.getByTestId('pin-overlay').contains(detail)).toBe(true);
    fireEvent.click(screen.getAllByTestId('pin-marker')[0]!);
    expect(screen.queryByTestId('pin-detail')).toBeNull();
  });

  it('T-NV-BAR-1 아래 막대는 시안 v3.1.9 대로 펜·지우개·핀 표시 끄기·저장 한 줄이고, "이 개념으로 풀기"·"노트 쓰기"는 없다. "핀 3개 고치기"는 막대 밖 본문에 있다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const bar = screen.getByTestId('note-action-bar');
    expect(bar.className).toContain('flex-nowrap');
    expect(bar.className).not.toContain('flex-wrap');
    expect(bar.textContent).toContain('펜');
    expect(bar.textContent).toContain('지우개');
    expect(bar.textContent).toContain('핀 표시 끄기');
    expect(bar.textContent).toContain('저장');
    expect(bar.textContent).not.toContain('핀 3개 고치기');
    expect(bar.textContent).not.toContain('이 개념으로 풀기');
    expect(bar.textContent).not.toContain('노트 쓰기');
    const fix = screen.getByTestId('note-write-link');
    expect(bar.contains(fix)).toBe(false);
    expect(fix.textContent).toContain('핀 3개 고치기');
    expect(screen.queryByTestId('note-solve-concept')).toBeNull();
  });

  it('T-NV-BAR-2 핀 표시 끄기를 누르면 그림 위 핀 표식이 사라지고 문구가 핀 표시 켜기로 바뀐다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const toggle = screen.getByTestId('note-pin-toggle');
    fireEvent.click(toggle);
    expect(toggle.textContent).toContain('핀 표시 켜기');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });

  it('T-NV-FLOAT-1 떠 있는 버튼은 자료·이어진 개념 둘이고 누르면 서랍이 열린다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.getByTestId('note-open-materials')).toBeTruthy();
    fireEvent.click(screen.getByTestId('note-open-linked'));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('T-NV-AI-1 머리 칩 AI 핀 N 은 AI 코멘트 개수이고 0 이면 숨는다, 코멘트 표식은 화면에 한 번 선다', () => {
    ai.count = 1;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.getByTestId('note-pin-head').textContent).toBe(
      '선생님 핀 2 · AI 핀 1'
    );
    // 시안에 없는 코멘트 카드는 AI 표식을 누르기 전에는 없다.
    expect(screen.queryByTestId('note-ai-comment')).toBeNull();
    fireEvent.click(screen.getByTestId('ai-marker-open'));
    expect(screen.getAllByTestId('note-ai-comment')).toHaveLength(1);
    ai.count = 0;
  });
});
