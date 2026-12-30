import { closeAiPin, toggleAiPin } from '@/features/unit-note/lib/ai-pin-store';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NoteAiPin } from './note-ai-pin';
import { NoteFloatingTools } from './note-view-floating';

vi.mock('./note-ai-state', () => ({
  useAiPinState: () => ({ status: 'loading', message: '읽는 중' }),
}));
vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNoteReferences: () => ({ query: { data: [] } }),
  useNotePins: () => ({ data: [] }),
}));
vi.mock('@/features/weakness-tree/hooks/use-tree', () => ({
  useMyTreeQuery: () => ({ data: { groups: [] } }),
}));
vi.mock('./material-panel', () => ({
  MaterialPanel: () => <textarea aria-label="자료 메모" />,
}));
vi.mock('./linked-concepts', () => ({
  pickLinkedConcepts: () => [],
  LinkedConcepts: ({ onOpen }: { onOpen: (item: unknown) => void }) => (
    <button
      type="button"
      onClick={() =>
        onOpen({ nodeId: 2, name: '로그', relation: '이어진 개념', src: null })
      }
    >
      노트 펼치기
    </button>
  ),
}));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NoteAiPin
        pageId={7}
        taken={[]}
      />
      <NoteFloatingTools
        nodeId={1}
        pageId={7}
        detail={{ teachingLayers: [], relatedProblems: [] } as never}
      />
    </QueryClientProvider>
  );
const bubble = () => screen.queryByTestId('note-ai-bubble');
const win = (name: string) => screen.queryByRole('dialog', { name });
const materials = () => win('자료 · 누르면 재생');
const linked = () => win('이어진 개념');
const click = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const openBubble = () => act(() => toggleAiPin(7));
const esc = (target: Element = document.body) =>
  fireEvent.keyDown(target, { key: 'Escape' });

afterEach(() => act(() => closeAiPin()));

describe('T-NV-ESC 위에 뜬 창부터 Esc 로 닫는다', () => {
  it.each([
    ['말풍선을 먼저 연 뒤', true],
    ['자료 창을 먼저 연 뒤', false],
  ])('T-NV-ESC-1 %s: 자료 창이 먼저, 말풍선이 다음이다', (_name, first) => {
    show();
    if (first) openBubble();
    click('note-open-materials');
    if (!first) openBubble();
    esc();
    expect(materials()).toBeNull();
    expect(bubble()).toBeInTheDocument();
    esc();
    expect(bubble()).toBeNull();
  });

  it('T-NV-ESC-2 창 둘이면 맨 앞 창부터 하나씩 닫는다', () => {
    show();
    openBubble();
    click('note-open-materials');
    click('note-open-linked');
    fireEvent.pointerDown(materials()!);
    esc();
    expect(materials()).toBeNull();
    expect(linked()).toBeInTheDocument();
    esc();
    expect(linked()).toBeNull();
    expect(bubble()).toBeInTheDocument();
  });

  it('T-NV-ESC-3 거절: 글을 입력 중이면 창도 말풍선도 닫지 않는다', () => {
    show();
    openBubble();
    click('note-open-materials');
    const memo = screen.getByLabelText('자료 메모');
    fireEvent.change(memo, { target: { value: '쓰던 글' } });
    esc(memo);
    expect(materials()).toBeInTheDocument();
    expect(bubble()).toBeInTheDocument();
    expect(memo).toHaveValue('쓰던 글');
  });

  it('T-NV-ESC-4 노트 크게 보기가 맨 위다: 그것만 닫힌다', () => {
    show();
    openBubble();
    click('note-open-linked');
    fireEvent.click(screen.getByRole('button', { name: '노트 펼치기' }));
    esc();
    expect(screen.queryByTestId('note-lightbox')).toBeNull();
    expect(linked()).toBeInTheDocument();
    expect(bubble()).toBeInTheDocument();
  });

  it('T-NV-ESC-5 거절: 쪽 메뉴가 열려 있으면 창을 닫지 않고, 창을 닫는 Esc 는 전체 화면에 닿지 않는다', () => {
    const behind = vi.fn();
    window.addEventListener('keydown', behind);
    show();
    click('note-open-materials');
    const menu = document.body.appendChild(document.createElement('div'));
    menu.dataset.testid = 'note-page-menu';
    esc();
    expect(materials()).toBeInTheDocument();
    menu.remove();
    behind.mockClear();
    esc();
    expect(materials()).toBeNull();
    expect(behind).not.toHaveBeenCalled();
    window.removeEventListener('keydown', behind);
  });
});

describe('A237 크게 보기 바깥 누름', () => {
  it('T-NV-LBX-1 어두운 바깥을 누르면 크게 보기만 닫히고, 안쪽을 누르면 안 닫힌다', () => {
    show();
    click('note-open-linked');
    fireEvent.click(screen.getByRole('button', { name: '노트 펼치기' }));
    const box = screen.getByTestId('note-lightbox');
    fireEvent.click(box.querySelector('figure')!);
    fireEvent.click(screen.getByText('아직 노트가 없어요'));
    expect(screen.getByTestId('note-lightbox')).toBeInTheDocument();
    fireEvent.click(box);
    expect(screen.queryByTestId('note-lightbox')).toBeNull();
    expect(linked()).toBeInTheDocument();
  });

  it('T-NV-LBX-3111 안쪽 글을 끌다 바깥에서 놓으면 닫히지 않는다', () => {
    show();
    click('note-open-linked');
    fireEvent.click(screen.getByRole('button', { name: '노트 펼치기' }));
    const box = screen.getByTestId('note-lightbox');
    fireEvent.pointerDown(screen.getByText('아직 노트가 없어요'));
    fireEvent.click(box);
    expect(screen.getByTestId('note-lightbox')).toBeInTheDocument();
    fireEvent.pointerDown(box);
    fireEvent.click(box);
    expect(screen.queryByTestId('note-lightbox')).toBeNull();
  });
});
