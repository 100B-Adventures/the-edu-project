import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

const detail = {
  nodeId: 16,
  pages: [{ pageId: 11, position: 1, viewUrl: 'https://img/11.png' }],
  teachingLayers: [
    {
      teachingNoteId: 5,
      title: '22일차 강의',
      summary: '순간변화율',
      taughtAt: null,
      studyRoomId: 760,
    },
  ],
  relatedProblems: [
    {
      wrongAnswerId: 9,
      title: '미분 문제',
      questionText: '',
      sourceText: '',
      reviewCount: 0,
      status: 'ACTIVE',
    },
  ],
};

// 저장본을 다 읽어야 필기 층이 손을 받는다.
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: vi.fn().mockResolvedValue([]),
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
  },
}));
// AI 핀 상태·말풍선은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('./note-ai-state', () => ({ useAiPinState: () => null }));
vi.mock('./note-ai-comment', () => ({
  NoteAiComment: () => <div data-testid="note-ai-comment" />,
  NoteAiMarker: () => (
    <button
      type="button"
      data-testid="note-ai-marker"
    >
      AI
    </button>
  ),
  useAiCommentCount: () => 0,
}));
vi.mock('./latest-version', () => ({ LatestVersion: () => null }));
vi.mock('@/features/note-pin/ui/teacher-note-pages', () => ({
  TeacherNotePages: () => <div data-testid="teacher-pages" />,
}));
vi.mock('@/features/weakness-tree/hooks/use-tree', () => ({
  useMyTreeQuery: () => ({
    data: {
      groups: [
        {
          nodes: [
            {
              nodeId: '1',
              parentId: null,
              displayName: '수',
              unitNotePageCount: 0,
            },
            {
              nodeId: '16',
              parentId: '1',
              displayName: '수와 식',
              unitNotePageCount: 1,
            },
            {
              nodeId: '17',
              parentId: '1',
              displayName: '다항식',
              unitNotePageCount: 1,
            },
          ],
        },
      ],
    },
    isPending: false,
  }),
}));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useAppendUnitNotePages: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteLibraryQuery: () => ({
    data: {
      nodes: [{ nodeId: 17, coverPage: { viewUrl: 'https://img/17.png' } }],
    },
  }),
  useUnitNoteDetailQuery: () => ({
    data: {
      totalPages: 1,
      nodes: [{ nodeId: 16, displayName: '수와 식' }],
      detail,
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({ data: [] }),
  useNoteReferences: () => ({ query: { data: [] } }),
  useNotePinMutations: () => ({
    add: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('../../hooks/use-student-note-detail', () => ({
  useStudentNoteDetailQuery: () => ({
    data: {
      totalPages: 1,
      nodes: [{ nodeId: 16, displayName: '수와 식' }],
      detail,
    },
    isPending: false,
  }),
}));

const open = (props: { studentId?: number } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NoteViewer
        nodeId={16}
        {...props}
      />
    </QueryClientProvider>
  );

describe('노트 보기 2차(시안 v3.25.2)', () => {
  const width = window.innerWidth;
  afterEach(() => {
    window.innerWidth = width;
  });

  it('T-NV-R2-1 자료를 누르면 펼침 안내가 뜨고 종이가 넓어지며, 다시 누르면 닫힌다', () => {
    open();
    fireEvent.click(screen.getByTestId('note-open-materials'));
    expect(
      screen.getByTestId('note-open-materials').getAttribute('aria-label')
    ).toBe('자료1');
    fireEvent.click(screen.getByTestId('note-material-pick'));
    expect(screen.getByTestId('note-material-preview').textContent).toContain(
      '노트를 크게 펼쳤어요'
    );
    expect(screen.getByTestId('note-material-link').getAttribute('href')).toBe(
      '/study-rooms/760/note/5'
    );
    expect(document.querySelector('[class*="1040px"]')).toBeTruthy();
    fireEvent.click(screen.getByTestId('note-material-pick'));
    expect(screen.queryByTestId('note-material-preview')).toBeNull();
    expect(document.querySelector('[class*="1040px"]')).toBeNull();
  });

  it('T-NV-SHEET-1 390(user-flow A238): 자료 창이 열려 있어도 "이어진 개념" 단추가 창 위에 남고 누르면 그 창으로 바뀐다', () => {
    window.innerWidth = 390;
    open();
    // 창이 닫혀 있으면 단추 층을 올리지 않는다.
    expect(screen.getByTestId('note-float-buttons').className).not.toContain(
      'max-shell:z-[calc'
    );
    fireEvent.click(screen.getByTestId('note-open-materials'));
    const buttons = screen.getByTestId('note-float-buttons');
    // 창(z-40)보다 위, 튜토리얼 층보다 아래. 창은 머리(접기·닫기)가 단추 줄 위에 서도록 높이 하한을 둔다.
    expect(buttons.className).toContain(
      'max-shell:z-[calc(var(--z-layer-disclosure)-1)]'
    );
    expect(screen.getByTestId('note-float-window').className).toContain(
      'max-shell:min-h-[min(15rem,calc(100dvh-5rem))]'
    );
    fireEvent.click(screen.getByTestId('note-open-linked'));
    expect(screen.getAllByTestId('note-float-window')).toHaveLength(1);
  });

  it('T-NV-R2-2 이어진 개념 카드를 누르면 크게 보기 레이어가 뜨고 "이 노트 열기"는 그 노트로 가는 링크, 닫기로 닫힌다', () => {
    open();
    fireEvent.click(screen.getByTestId('note-open-linked'));
    fireEvent.click(screen.getAllByTestId('note-linked-open')[0]!);
    const box = screen.getByRole('dialog', { name: '노트 크게 보기' });
    expect(
      within(box)
        .getByRole('link', { name: '이 노트 열기' })
        .getAttribute('href')
    ).toBe('/dashboard/student/unit-notes/17');
    fireEvent.click(within(box).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog', { name: '노트 크게 보기' })).toBeNull();
  });

  it('T-NV-R2-3 이어진 개념 창 끝에 "이 개념 쓰는 문제" 카드가 있고 그 문제 복습으로 간다', () => {
    open();
    fireEvent.click(screen.getByTestId('note-open-linked'));
    const card = screen.getByTestId('note-linked-problems');
    expect(card.textContent).toContain('N회독 1문제');
    expect(card.getAttribute('href')).toContain('9');
  });

  it('T-NV-R2-4 선생님 화면도 같은 1단이고 "학생 상세 ›" 링크가 있으며 학생 전용 막대는 없다', () => {
    open({ studentId: 5 });
    expect(screen.getByTestId('teacher-pages')).toBeTruthy();
    expect(screen.getByTestId('note-student-detail').getAttribute('href')).toBe(
      '/dashboard/teacher/students/5'
    );
    expect(screen.queryByTestId('note-action-bar')).toBeNull();
    expect(screen.queryByTestId('note-open-linked')).toBeNull();
    expect(screen.getByTestId('note-open-materials')).toBeTruthy();
  });

  it('T-NV-R3-1 시안 note-view 에 없는 보라색 AI 표식은 종이 위에 없다(전체 화면 버튼을 가리지 않는다)', () => {
    open();
    expect(screen.queryByTestId('note-ai-marker')).toBeNull();
  });

  it('T-NV-ZOOM-1 머리 "전체 화면" 단추를 누르면 화면 전체로 커지고(aria-pressed, 위·아래 막대는 떠 있다) 같은 단추로 돌아온다', async () => {
    open();
    // 저장본과 초안을 다 읽은 뒤에 손을 받는다.
    await waitFor(() =>
      expect(
        screen.getByTestId('note-ink-layer').getAttribute('data-writing')
      ).toBe('true')
    );
    const stage = () => screen.getByTestId('note-view-stage');
    const toggle = () => screen.getByRole('button', { name: '전체 화면' });
    expect(stage().getAttribute('data-full')).toBe('false');
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle());
    expect(stage().getAttribute('data-full')).toBe('true');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    // 전체 화면에서도 펜이 써진다.
    expect(screen.getByTestId('note-ink-layer').getAttribute('data-tool')).toBe(
      'pen'
    );
    expect(
      screen.getByTestId('note-ink-layer').getAttribute('data-writing')
    ).toBe('true');
    // 전체 화면은 셸 바깥(문서 맨 위 층)에 그린다.
    expect(stage().parentElement).toBe(document.body);
    expect(screen.getByTestId('note-action-bar')).toBeTruthy();
    fireEvent.click(toggle());
    expect(stage().getAttribute('data-full')).toBe('false');
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('T-NV-ZOOM-3 쓸 수 있는 노트의 종이에는 확대("크게 보기") 단추가 없다(펜을 대도 확대 토글만 뜨던 결함, 회장 12-17)', () => {
    open();
    expect(screen.queryByTestId('note-zoom-button')).toBeNull();
    expect(screen.queryByRole('dialog', { name: '노트 크게 보기' })).toBeNull();
  });

  it('T-NV-ZOOM-2 종이를 누르거나 두 번 눌러도 전체 화면이 켜지지 않고(누름은 필기다), 단추로 연 전체 화면은 Esc 로 닫힌다', () => {
    open();
    const state = () =>
      screen.getByTestId('note-view-stage').getAttribute('data-full');
    for (let i = 0; i < 10; i++)
      fireEvent.click(screen.getByTestId('note-page-image'));
    fireEvent.doubleClick(screen.getByTestId('note-page-image'));
    fireEvent.keyDown(screen.getByTestId('note-page-image'), { key: 'Enter' });
    expect(state()).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: '전체 화면' }));
    expect(state()).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(state()).toBe('false');
  });

  it('T-NV-INK-1 N4 처음부터 펜이 골라져 있고, 전체 화면이 아니어도 필기 층이 손을 받으며, 펜을 한 번 누르면 색·굵기 창이 열린다', async () => {
    open();
    // 저장본과 초안을 다 읽은 뒤에 손을 받는다.
    await waitFor(() =>
      expect(
        screen.getByTestId('note-ink-layer').getAttribute('data-writing')
      ).toBe('true')
    );
    const layer = screen.getByTestId('note-ink-layer');
    expect(layer.getAttribute('data-tool')).toBe('pen');
    expect(layer.getAttribute('data-writing')).toBe('true');
    expect(screen.getByTestId('edit-tool-pen')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.queryByTestId('edit-pen-popover')).toBeNull();
    fireEvent.click(screen.getByTestId('edit-tool-pen'));
    expect(screen.getByTestId('edit-pen-popover')).toBeTruthy();
    expect(screen.queryByText('내가 쓴 판', { exact: false })).toBeNull();
  });

  it('T-NV-INK-2 N18 노트 상세의 도구 막대는 공용 부품이다: 펜·지우개·되돌리기·사진 버튼이 쓰기·풀이와 같은 이름으로 있다', () => {
    open();
    const bar = screen.getByTestId('note-action-bar');
    for (const id of [
      'edit-tool-pen',
      'edit-tool-eraser',
      'edit-tool-undo',
      'edit-photo-button',
    ])
      expect(bar.querySelector(`[data-testid="${id}"]`)).toBeTruthy();
  });
});
