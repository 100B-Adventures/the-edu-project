import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

vi.mock('./linked-concepts', () => ({
  LinkedConcepts: () => null,
  pickLinkedConcepts: () => [],
}));
const ai = vi.hoisted(() => ({ count: 0 }));
// AI 핀 상태·말풍선은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('./note-ai-state', () => ({
  useAiPinState: () =>
    ai.count
      ? {
          status: 'ready',
          comment: {
            summary: '',
            strengths: [],
            improvements: [],
            references: [],
          },
        }
      : null,
}));
vi.mock('./note-ai-comment', () => ({
  useAiCommentCount: () => ai.count,
}));
vi.mock('./latest-version', () => ({ LatestVersion: () => null }));
vi.mock('./material-panel', () => ({ MaterialPanel: () => null }));
vi.mock('@/features/weakness-tree/hooks/use-tree', () => ({
  useMyTreeQuery: () => ({ data: { groups: [] }, isPending: false }),
}));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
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

  it('T-F1-A217 ?pins=open 으로 들어오면 선생님 핀 말풍선이 한꺼번에 열리고 학생 본인 핀은 열리지 않는다(시안 note-view.html:146)', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer
          nodeId={16}
          initialPinsOpen
        />
      </QueryClientProvider>
    );
    expect(screen.getAllByTestId('pin-detail')).toHaveLength(2);
  });

  it('T-F1-A217b 거절: ?pins=open 이 없으면 말풍선은 닫혀 있다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.queryByTestId('pin-detail')).toBeNull();
  });

  it('T-NV-BAR-1 아래 막대는 풀이 화면과 같은 아이콘 도구(펜·지우개·되돌리기·저장)이고, 핀 켜고 끄기·"이 개념으로 풀기"·"노트 쓰기"·"핀 고치기"는 막대에 없다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const bar = screen.getByTestId('note-action-bar');
    expect(bar.className).toContain('flex-nowrap');
    // 1024 이상은 한 줄, 390 은 줄바꿈(저장이 한 줄 전체 폭, 정의서 edit-toolbar.md 390 규칙)이다.
    expect(bar.className).not.toMatch(/(^| )flex-wrap/);
    expect(bar.className).toContain('max-shell:flex-wrap');
    for (const name of ['지우개', '되돌리기', '저장']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.getByTestId('edit-tool-pen')).toBeTruthy();
    // 사진 버튼 글자 "사진"은 1024 이상에서만 보이고(390 은 sr-only) 이름은 읽는 글로 남는다(시안 v3.1.10).
    expect(bar.textContent).toBe('사진저장');
    expect(screen.queryByTestId('note-pin-toggle')).toBeNull();
    expect(screen.queryByTestId('note-write-link')).toBeNull();
    expect(screen.queryByTestId('note-solve-concept')).toBeNull();
    // 펜은 다른 쓰기 화면으로 보내는 링크가 아니라 그 자리에서 쓰는 도구다.
    expect(screen.getByTestId('edit-tool-pen').tagName).toBe('BUTTON');
  });

  it('T-NV-BAR-2 위쪽 "선생님 핀 N" 칩을 누르면 그림 위 핀 표식이 사라지고 다시 누르면 돌아온다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    const chip = screen.getByTestId('note-pin-head');
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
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

  it('T-NV-AI-1 머리 칩 AI 핀 N 은 AI 코멘트 개수이고 0 이면 숨는다, AI 핀은 서고 말풍선은 누르기 전에는 없다', () => {
    ai.count = 1;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NoteViewer nodeId={16} />
      </QueryClientProvider>
    );
    expect(screen.getByTestId('note-pin-head').textContent).toBe(
      '선생님 핀 2 · AI 핀 1'
    );
    expect(screen.getByRole('button', { name: 'AI 핀' })).toBeInTheDocument();
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
    ai.count = 0;
  });
});
