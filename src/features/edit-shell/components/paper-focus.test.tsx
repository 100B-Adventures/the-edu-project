import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';

import {
  PaperFocusButton,
  PaperFocusStrip,
  usePaperFocus,
} from './paper-focus';

const Harness = () => {
  const [focus, setFocus] = usePaperFocus(true);
  return (
    <div>
      {!focus && <PaperFocusButton onClick={() => setFocus(true)} />}
      {focus && (
        <PaperFocusStrip
          label="노트 쓰기"
          onExit={() => setFocus(false)}
        />
      )}
    </div>
  );
};

describe('집중 모드(paper-shell 부품 2)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-paper-focus');
  });

  test('T-PAPER-FOCUS-1 집중을 누르면 메뉴를 걷는 표시가 켜지고 얇은 줄만 남으며, 집중 끄기로 돌아온다', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '집중' }));
    expect(document.documentElement.getAttribute('data-paper-focus')).toBe(
      'true'
    );
    expect(screen.getByTestId('paper-focus-strip')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '집중 끄기' }));
    expect(document.documentElement.hasAttribute('data-paper-focus')).toBe(
      false
    );
    expect(screen.getByRole('button', { name: '집중' })).toBeInTheDocument();
  });

  test('T-PAPER-FOCUS-2 Esc 로도 집중이 꺼지고, 켠 값은 기기에 남아 다시 열면 이어진다', () => {
    const first = render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: '집중' }));
    first.unmount();
    expect(document.documentElement.hasAttribute('data-paper-focus')).toBe(
      false
    );
    render(<Harness />);
    expect(screen.getByTestId('paper-focus-strip')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('paper-focus-strip')).not.toBeInTheDocument();
  });
});
