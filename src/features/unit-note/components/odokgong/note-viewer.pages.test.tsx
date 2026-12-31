import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { NoteViewer } from './note-viewer';

vi.mock('./linked-concepts', () => ({
  LinkedConcepts: () => null,
  pickLinkedConcepts: () => [],
}));
// AI 핀 상태·말풍선은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('./note-ai-state', () => ({
  useAiPinState: (pageId: number) =>
    pageId === 22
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
  useAiCommentCount: (pageId: number) => (pageId === 22 ? 1 : 0),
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
      totalPages: 2,
      nodes: [{ nodeId: 16, displayName: '수와 식' }],
      detail: {
        nodeId: 16,
        pages: [
          { pageId: 11, position: 1, viewUrl: 'https://img/11.png' },
          { pageId: 22, position: 2, viewUrl: 'https://img/22.png' },
        ],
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
  useNoteReferences: () => ({ query: { data: [] } }),
  useNotePinMutations: () => ({
    add: { mutate: vi.fn(), isPending: false },
    update: { mutate: vi.fn(), isPending: false },
  }),
}));
vi.mock('../../hooks/use-student-note-detail', () => ({
  useStudentNoteDetailQuery: () => ({ data: undefined }),
}));

const open = (props: { initialPageId?: number } = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NoteViewer
        nodeId={16}
        {...props}
      />
    </QueryClientProvider>
  );

describe('노트 보기 쪽 넘김과 쪽별 AI 코멘트', () => {
  it('T-NV-PAGE-1 한 번에 한 쪽만 보이고 › 로 다음 쪽이 열린다(쪽 안내는 머리 칩 옆)', () => {
    open();
    expect(screen.getByTestId('note-meta').textContent).toContain('2쪽');
    expect(screen.getByTestId('note-page-nav').textContent).toContain(
      '1 / 2쪽'
    );
    fireEvent.click(screen.getByRole('button', { name: '다음 쪽' }));
    expect(screen.getByTestId('note-page-nav').textContent).toContain(
      '2 / 2쪽'
    );
    expect(screen.getByTestId('note-pin-head').textContent).toBe('AI 핀 1');
    expect(screen.getByRole('button', { name: 'AI 핀' })).toBeInTheDocument();
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
  });

  it('T-NV-PAGE-2 ?pageId 로 들어오면 그 쪽을 연다', () => {
    open({ initialPageId: 22 });
    expect(screen.getByTestId('note-page-nav').textContent).toContain(
      '2 / 2쪽'
    );
    expect(screen.getByTestId('note-pin-head').textContent).toBe('AI 핀 1');
  });

  it('T-NV-PAGE-3 키보드 좌우 화살표로 쪽을 넘긴다', () => {
    open();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('note-page-nav').textContent).toContain(
      '2 / 2쪽'
    );
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByTestId('note-page-nav').textContent).toContain(
      '1 / 2쪽'
    );
  });

  it('T-NV-PAGE-4 전체 화면에서도 단추로 쪽을 넘길 수 있다(터치 기기)', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: '전체 화면' }));
    fireEvent.click(screen.getByRole('button', { name: '다음 쪽' }));
    expect(screen.getByTestId('note-full-pager').textContent).toContain(
      '2 / 2쪽'
    );
  });
});

describe('노트를 보는 중에 다른 쪽의 핀 알림을 누른다', () => {
  it('T-NV-PAGE-PIN 주소의 쪽이 바뀌면 그 쪽으로 넘어간다', () => {
    const client = new QueryClient();
    const view = (initialPageId: number) => (
      <QueryClientProvider client={client}>
        <NoteViewer
          nodeId={16}
          initialPageId={initialPageId}
        />
      </QueryClientProvider>
    );
    const { rerender, container } = render(view(11));
    expect(container.innerHTML).toContain('https://img/11.png');
    rerender(view(22));
    expect(container.innerHTML).toContain('https://img/22.png');
    expect(container.innerHTML).not.toContain('https://img/11.png');
  });

  const linked = () => {
    const client = new QueryClient();
    const view = (initialPageId: number, initialPinId: number) => (
      <QueryClientProvider client={client}>
        <NoteViewer
          nodeId={16}
          initialPageId={initialPageId}
          initialPinId={initialPinId}
        />
      </QueryClientProvider>
    );
    const rendered = render(view(22, 1));
    fireEvent.click(screen.getByRole('button', { name: '앞 쪽' }));
    expect(rendered.container.innerHTML).toContain('https://img/11.png');
    return { ...rendered, view };
  };

  it('T-NV-PAGE-PIN-2 쪽을 넘겨 둔 뒤 같은 쪽의 다른 핀 알림을 누르면 그 쪽으로 돌아온다', () => {
    const { rerender, container, view } = linked();
    rerender(view(22, 2));
    expect(container.innerHTML).toContain('https://img/22.png');
    expect(container.innerHTML).not.toContain('https://img/11.png');
  });

  it('T-NV-PAGE-PIN-3 주소가 그대로면 사용자가 넘긴 쪽에 머문다', () => {
    const { rerender, container, view } = linked();
    rerender(view(22, 1));
    expect(container.innerHTML).toContain('https://img/11.png');
    expect(container.innerHTML).not.toContain('https://img/22.png');
  });
});
