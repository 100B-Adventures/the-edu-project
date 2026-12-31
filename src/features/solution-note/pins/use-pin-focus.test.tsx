import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePinFocus } from './use-pin-focus';

const setup = () => {
  document.body.innerHTML = `
    <div id="w-ex">해설</div>
    <button data-testid="edit-rail-explanation">해설</button>
    <div data-testid="solution-pins"><button data-selected="true"></button></div>
    <div data-testid="solution-pin-card" data-shape="sheet"></div>`;
  const panel = document.getElementById('w-ex')!;
  const launcher = document.querySelector<HTMLElement>(
    '[data-testid="edit-rail-explanation"]'
  )!;
  return { panel, launcher };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('핀을 연 동안의 해설 창', () => {
  it('덮는 해설 창은 감추고, 핀을 닫으면 되돌린다', () => {
    const { panel } = setup();
    const { rerender } = renderHook(
      ({ openId }) => usePinFocus(openId, openId !== null, () => {}),
      { initialProps: { openId: 1 as number | null } }
    );
    expect(panel.style.display).toBe('none');
    rerender({ openId: null });
    expect(panel.style.display).toBe('');
  });

  it('감춘 동안 해설을 누르면 해설이 돌아오고 핀을 닫는다(창 토글은 돌지 않는다)', () => {
    const { panel, launcher } = setup();
    const toggle = vi.fn();
    launcher.addEventListener('click', toggle);
    const close = vi.fn();
    renderHook(() => usePinFocus(1, true, close));
    launcher.click();
    expect(panel.style.display).toBe('');
    expect(close).toHaveBeenCalledTimes(1);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('그림이 늦게 떠 표식이 막대 밑으로 가면 다시 스크롤한다', () => {
    setup();
    const marker = document.querySelector<HTMLElement>(
      '[data-selected="true"]'
    )!;
    let top = 100;
    marker.getBoundingClientRect = () =>
      ({ top, bottom: top + 44, left: 0, right: 44 }) as DOMRect;
    document.querySelector('[data-testid="solution-pin-card"]')!.remove();
    const scrollBy = vi.fn();
    window.scrollBy = scrollBy;
    const { rerender } = renderHook(
      ({ layout }) => usePinFocus(1, true, () => {}, layout),
      { initialProps: { layout: 'a' } }
    );
    expect(scrollBy).not.toHaveBeenCalled();
    top = window.innerHeight + 10;
    rerender({ layout: 'b' });
    expect(scrollBy).toHaveBeenCalledTimes(1);
    document.body.append(document.createElement('img'));
    document.querySelector('img')!.dispatchEvent(new Event('load'));
    expect(scrollBy).toHaveBeenCalledTimes(2);
  });
});
