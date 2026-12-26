import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCoachScroll } from './use-coach-scroll';

let resize = () => {};
const observed = vi.fn();

/** 높이 236 답 칸. 마지막 말은 내용 안 `top` 자리에서 `height` 만큼 차지한다. */
const area = (size: { top: number; height: number }) => {
  const node = document.createElement('div');
  const last = document.createElement('div');
  node.append(last);
  Object.defineProperty(node, 'clientHeight', { value: 236 });
  Object.defineProperty(node, 'scrollHeight', {
    get: () => size.top + size.height,
  });
  node.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
  last.getBoundingClientRect = () =>
    ({ top: size.top - node.scrollTop }) as DOMRect;
  return { current: node };
};

describe('AI 질문 창 대화 스크롤', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe = observed;
        disconnect = vi.fn();
      }
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('T-COACH-SCROLL-1 마지막 말이 칸보다 짧으면 맨 아래로 내린다', () => {
    const ref = area({ top: 300, height: 100 });
    renderHook(() => useCoachScroll(ref, [], false));
    expect(ref.current.scrollTop).toBe(164);
  });

  it('T-COACH-SCROLL-2 답이 뒤늦게 자라 칸보다 길어지면 답의 머리에 맞춘다', () => {
    const size = { top: 300, height: 60 };
    const ref = area(size);
    renderHook(() => useCoachScroll(ref, [], false));
    expect(ref.current.scrollTop).toBe(124);
    size.height = 340;
    resize();
    expect(ref.current.scrollTop).toBe(292);
    expect(observed).toHaveBeenCalledWith(ref.current.lastElementChild);
  });

  it('T-COACH-SCROLL-3 올려 읽는 중에는 칸 크기가 바뀌어도 옮기지 않고, 창을 옮겨 처음으로 돌아가면 읽던 자리로 되돌린다', () => {
    const ref = area({ top: 300, height: 340 });
    renderHook(() => useCoachScroll(ref, [], false));
    ref.current.scrollTop = 100;
    ref.current.dispatchEvent(new Event('scroll'));
    resize();
    expect(ref.current.scrollTop).toBe(100);
    ref.current.scrollTop = 0;
    resize();
    expect(ref.current.scrollTop).toBe(100);
  });

  it('T-COACH-SCROLL-4 대기 표시 중 올려 읽어도 답이 오면 새 답의 머리로 옮긴다', () => {
    const size = { top: 300, height: 40 };
    const ref = area(size);
    const { rerender } = renderHook(
      ({ waiting }) => useCoachScroll(ref, [], waiting),
      { initialProps: { waiting: true } }
    );
    expect(ref.current.scrollTop).toBe(104);
    ref.current.scrollTop = 20;
    ref.current.dispatchEvent(new Event('scroll'));
    resize();
    expect(ref.current.scrollTop).toBe(20);
    size.height = 340;
    rerender({ waiting: false });
    expect(ref.current.scrollTop).toBe(292);
  });

  it('T-COACH-SCROLL-5 긴 답의 아래쪽을 읽는 중에 칸 크기가 바뀌어도 답의 머리로 되돌아가지 않는다', () => {
    const ref = area({ top: 300, height: 600 });
    renderHook(() => useCoachScroll(ref, [], false));
    ref.current.scrollTop = 500;
    ref.current.dispatchEvent(new Event('scroll'));
    resize();
    expect(ref.current.scrollTop).toBe(500);
  });
});
