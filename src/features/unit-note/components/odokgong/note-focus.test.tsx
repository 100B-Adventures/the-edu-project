import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NoteFocusBar, NoteFocusToggle } from './note-focus';

describe('T-FOCUS 집중 모드(A324·A325, 시안 v3.1.10 부품 2)', () => {
  it('T-FOCUS1 머리 집중 단추가 집중을 켜고, 얇은 줄에는 이름·쪽·전체 화면·집중 끄기가 있다', async () => {
    const onFocus = vi.fn();
    const { unmount } = render(<NoteFocusToggle onFocus={onFocus} />);
    await userEvent.click(screen.getByTestId('note-focus-toggle'));
    expect(onFocus).toHaveBeenCalled();
    unmount();
    const onExit = vi.fn();
    const onFull = vi.fn();
    const onPages = vi.fn();
    render(
      <NoteFocusBar
        title="수와 식"
        index={1}
        total={3}
        onPages={onPages}
        onFull={onFull}
        onExit={onExit}
      />
    );
    expect(screen.getByTestId('note-focus-bar')).toHaveTextContent('수와 식');
    expect(screen.getByTestId('note-focus-bar')).toHaveTextContent('2 / 3쪽');
    // 시안 .nk-strip: 쪽 목록 단추가 띠에 있어 집중 중에도 목록을 연다.
    await userEvent.click(screen.getByRole('button', { name: '쪽 목록' }));
    expect(onPages).toHaveBeenCalled();
    await userEvent.click(screen.getByTestId('note-focus-bar-full'));
    expect(onFull).toHaveBeenCalled();
    await userEvent.click(screen.getByTestId('note-focus-exit'));
    expect(onExit).toHaveBeenCalled();
  });
});
