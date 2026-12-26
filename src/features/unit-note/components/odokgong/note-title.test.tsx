import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NoteTitle } from './note-title';

const mutate = vi.fn();
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ mutate }),
}));

const renderTitle = () => {
  render(
    <NoteTitle
      nodeId={16}
      saved="처음 제목"
      fallback="수와 식 개념노트"
    />
  );
  return screen.getByRole('textbox', { name: '노트 제목' });
};

describe('NoteTitle', () => {
  beforeEach(() => mutate.mockClear());

  it('긴 제목이 접히도록 여러 줄 칸을 쓴다', () => {
    expect(renderTitle().tagName).toBe('TEXTAREA');
  });

  it('붙여 넣은 줄바꿈은 공백이 된다', () => {
    const box = renderTitle();
    fireEvent.change(box, {
      target: { value: '삼각함수\r\n덧셈정리\n\n복습' },
    });
    expect(box).toHaveValue('삼각함수 덧셈정리 복습');
  });

  it('Enter 는 줄을 바꾸지 않고 저장한다', async () => {
    const user = userEvent.setup();
    const box = renderTitle();
    await user.type(box, ' 2{Enter}');
    expect(box).toHaveValue('처음 제목 2');
    expect(box).not.toHaveFocus();
    expect(mutate).toHaveBeenCalledWith('처음 제목 2', expect.anything());
  });

  it('한글 조합 중 Enter 는 저장도 줄바꿈도 하지 않는다', () => {
    const box = renderTitle();
    box.focus();
    fireEvent.change(box, { target: { value: '처음 제목 가' } });
    // false = preventDefault 되어 줄바꿈이 들어가지 않는다.
    expect(fireEvent.keyDown(box, { key: 'Enter', isComposing: true })).toBe(
      false
    );
    expect(fireEvent.keyDown(box, { key: 'Enter', keyCode: 229 })).toBe(false);
    expect(box).toHaveFocus();
    expect(mutate).not.toHaveBeenCalled();
  });

  it('Esc 는 마지막으로 저장한 제목으로 돌린다', async () => {
    const user = userEvent.setup();
    const box = renderTitle();
    await user.type(box, ' 바꿈{Escape}');
    expect(box).toHaveValue('처음 제목');
    expect(mutate).not.toHaveBeenCalled();
  });
});
