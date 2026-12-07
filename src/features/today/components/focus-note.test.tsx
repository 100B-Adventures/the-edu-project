import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { FocusNote } from './focus-note';

describe('FocusNote 자주 볼 메모(시안 v3.1.9 today.html)', () => {
  beforeEach(() => window.localStorage.clear());

  it('T-FN-1 메모를 적으면 다시 그려도 남고, 명언 탭에서는 명언 한 줄이 보인다', () => {
    const first = render(<FocusNote />);
    fireEvent.change(screen.getByTestId('focus-note-text'), {
      target: { value: '외분점은 그림부터' },
    });
    first.unmount();
    render(<FocusNote />);
    expect(
      (screen.getByTestId('focus-note-text') as HTMLTextAreaElement).value
    ).toBe('외분점은 그림부터');
    fireEvent.click(screen.getByRole('tab', { name: '명언' }));
    expect(
      screen.getByTestId('focus-note-quote').textContent?.length
    ).toBeGreaterThan(5);
  });

  it('T-FN-2 ON 스위치를 누르면 꺼짐 안내가 뜨고 다시 누르면 메모 칸이 돌아온다(죽은 버튼 아님)', () => {
    render(<FocusNote />);
    const toggle = screen.getByTestId('focus-note-switch');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(toggle);
    expect(screen.queryByTestId('focus-note-text')).toBeNull();
    expect(screen.getByText(/메모를 꺼 두었어요/)).toBeTruthy();
    fireEvent.click(toggle);
    expect(screen.getByTestId('focus-note-text')).toBeTruthy();
  });
});
