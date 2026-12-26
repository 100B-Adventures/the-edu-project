import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NoteNotFound } from './note-not-found';
import { NotePageList } from './note-page-list';
import { NoteStageFrame } from './note-stage-frame';
import { PinHead } from './pin-head';

vi.mock('@/features/unit-note/hooks/use-note-collaboration', () => ({
  useNotePins: () => ({ data: [{ authorRole: 'ROLE_TEACHER' }] }),
}));
// AI 핀 상태·말풍선은 note-ai-pin.test.tsx 가 실제 부품으로 본다.
vi.mock('./note-ai-state', () => ({ useAiPinState: () => null }));
vi.mock('./note-ai-comment', () => ({ useAiCommentCount: () => 1 }));

const pages = [1, 2, 3].map((pageId) => ({
  pageId,
  viewUrl: null,
  source: 'PEN' as const,
})) as never;

const list = (move = vi.fn()) => {
  render(
    <NotePageList
      pages={pages}
      index={0}
      ops={{ busy: false, addBlank: vi.fn(), move, remove: vi.fn() }}
      onSelect={vi.fn()}
      onClose={vi.fn()}
    />
  );
  return move;
};

describe('디자인 QA ec42e91 노트 묶음(시안 v3.1.13)', () => {
  it('전체 화면은 머리 줄을 그리지 않고 "전체 화면 끄기" 글자 단추만 띄운다', () => {
    const toggle = vi.fn();
    render(
      <NoteStageFrame
        full
        wide={false}
        onToggleFull={toggle}
        header={<h1>머리 제목</h1>}
        body={<p>종이</p>}
        floating={null}
      />
    );
    expect(screen.queryByText('머리 제목')).toBeNull();
    const exit = screen.getByRole('button', { name: '전체 화면' });
    expect(exit).toHaveTextContent('전체 화면 끄기');
    expect(exit).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(exit);
    expect(toggle).toHaveBeenCalled();
  });

  it('쪽 메뉴는 항목마다 아이콘이 있고 구분선 두 개, 목록 밖 화면 좌표(fixed)에 뜬다', async () => {
    list();
    await userEvent.click(screen.getAllByTestId('note-page-menu-button')[0]!);
    const menu = screen.getByTestId('note-page-menu');
    expect(menu.className).toContain('fixed');
    expect(parseInt(menu.style.left, 10)).toBeGreaterThanOrEqual(8);
    expect(menu.querySelectorAll('hr')).toHaveLength(2);
    expect(menu.querySelectorAll('[role="menuitem"] svg')).toHaveLength(5);
  });

  it('손잡이를 끌어 3쪽 위에 놓으면 그 자리로 옮긴다', () => {
    const move = list();
    const third = screen.getAllByTestId('note-page-thumb')[2]!;
    const original = document.elementFromPoint;
    document.elementFromPoint = () => third;
    fireEvent.pointerDown(screen.getAllByTestId('note-page-grip')[0]!);
    fireEvent.pointerUp(window);
    document.elementFromPoint = original;
    expect(move).toHaveBeenCalledWith(0, 2);
  });

  it('끌기가 취소되면 다음 누름에 쪽이 옮겨지지 않는다', () => {
    const move = list();
    const third = screen.getAllByTestId('note-page-thumb')[2]!;
    const original = document.elementFromPoint;
    document.elementFromPoint = () => third;
    fireEvent.pointerDown(screen.getAllByTestId('note-page-grip')[0]!);
    fireEvent(window, new Event('pointercancel'));
    fireEvent.pointerUp(window);
    document.elementFromPoint = original;
    expect(move).not.toHaveBeenCalled();
  });

  it('핀을 숨겨도 "선생님 핀" 칩은 흐려지지 않는다', () => {
    render(
      <PinHead
        pageId={1}
        scope="student"
        hidden
        onToggle={vi.fn()}
      />
    );
    expect(screen.getByTestId('note-pin-chip').className).not.toContain(
      'opacity'
    );
  });

  it('없는 노트 안내는 흰 카드와 둥근 진한 단추다', () => {
    render(<NoteNotFound />);
    expect(screen.getByTestId('note-not-found').className).toContain(
      'bg-white'
    );
    const link = screen.getByRole('link', { name: '내 노트' });
    expect(link.className).toContain('rounded-button');
    expect(link.className).toContain('bg-odok-cta');
  });
});
