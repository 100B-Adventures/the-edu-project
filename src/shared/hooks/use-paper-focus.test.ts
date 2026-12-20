import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { PAPER_FOCUS_KEY, usePaperFocus } from './use-paper-focus';

describe('T-FOCUS-HOOK 집중 상태는 기기에 남고 Esc 로 꺼진다', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.paperFocus;
  });
  it('T-FOCUS-HOOK1 켜면 html 표식과 저장이 생기고 Esc 로 꺼진다', () => {
    const { result } = renderHook(() => usePaperFocus());
    act(() => result.current.setFocus(true));
    expect(document.documentElement.dataset.paperFocus).toBe('true');
    expect(window.localStorage.getItem(PAPER_FOCUS_KEY)).toBe('1');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(result.current.focus).toBe(false);
    expect(document.documentElement.dataset.paperFocus).toBeUndefined();
  });
  it('T-FOCUS-HOOK2 거절: 전체 화면 중(suspendEsc)에는 Esc 가 집중을 끄지 않는다', () => {
    const { result } = renderHook(() => usePaperFocus(true));
    act(() => result.current.setFocus(true));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(result.current.focus).toBe(true);
  });
  it('T-FOCUS-HOOK3 거절: 집중을 쓰지 않는 화면(선생님 노트 보기)은 저장값이 1 이어도 켜지지 않고 화면 표식도 없다', () => {
    window.localStorage.setItem(PAPER_FOCUS_KEY, '1');
    const { result } = renderHook(() => usePaperFocus(false, false));
    expect(result.current.focus).toBe(false);
    expect(document.documentElement.dataset.paperFocus).toBeUndefined();
    act(() => result.current.setFocus(true));
    expect(result.current.focus).toBe(false);
    expect(window.localStorage.getItem(PAPER_FOCUS_KEY)).toBe('1');
  });
  it('T-FOCUS-HOOK4 켜는 화면에서는 저장값 1 을 붙은 뒤에 읽어 켠다', () => {
    window.localStorage.setItem(PAPER_FOCUS_KEY, '1');
    const { result } = renderHook(() => usePaperFocus());
    expect(result.current.focus).toBe(true);
    expect(document.documentElement.dataset.paperFocus).toBe('true');
  });
});
