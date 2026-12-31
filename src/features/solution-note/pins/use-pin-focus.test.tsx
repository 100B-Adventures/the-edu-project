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

/** 화면 768. 머리줄 아래 끝 72, 아래 막대 위 649(QA 1024 실측). */
const layout = (marker: [number, number], card: [number, number] | null) => {
  setup();
  document.body.insertAdjacentHTML(
    'beforeend',
    '<div data-testid="edit-shell-header"></div><div data-testid="edit-bottom-bar"></div>'
  );
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(768);
  const put = (selector: string, top: number, bottom: number) => {
    document.querySelector(selector)!.getBoundingClientRect = () =>
      ({ top, bottom, height: bottom - top, left: 0, right: 44 }) as DOMRect;
  };
  put('[data-testid="edit-shell-header"]', 0, 72);
  put('[data-testid="edit-bottom-bar"]', 649, 768);
  put('[data-selected="true"]', ...marker);
  const bubble = document.querySelector<HTMLElement>(
    '[data-testid="solution-pin-card"]'
  )!;
  if (card) {
    bubble.dataset.shape = 'bubble';
    put('[data-testid="solution-pin-card"]', ...card);
  } else bubble.remove();
  const scrollBy = vi.fn();
  window.scrollBy = scrollBy;
  return { scrollBy, put };
};

describe('핀과 말풍선이 함께 보이게', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('말풍선 아래가 막대에 잘리면 둘의 가운데를 보이는 곳 가운데로 옮긴다', () => {
    const { scrollBy } = layout([528, 572], [576, 655]);
    renderHook(() => usePinFocus(1, true, () => {}));
    // 둘의 가운데 591.5, 보이는 곳(72~649) 가운데 360.5
    expect(scrollBy).toHaveBeenCalledWith({ top: 231 });
  });

  it('말풍선 위가 머리줄에 가리면 내려 보인다', () => {
    const { scrollBy } = layout([160, 204], [40, 130]);
    renderHook(() => usePinFocus(1, true, () => {}));
    expect(scrollBy).toHaveBeenCalledWith({ top: -238.5 });
  });

  it('둘 다 보이면 스크롤하지 않는다', () => {
    const { scrollBy } = layout([300, 344], [348, 440]);
    renderHook(() => usePinFocus(1, true, () => {}));
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it.each([
    ['휠', () => new Event('wheel')],
    ['손가락 끌기', () => new Event('touchmove')],
    ['자판', () => new KeyboardEvent('keydown', { key: 'PageDown' })],
  ])(
    '학생이 %s 로 스크롤한 뒤에는 늦게 뜬 그림이 다시 끌어오지 않는다',
    (_name, event) => {
      vi.useFakeTimers();
      const { scrollBy, put } = layout([300, 344], null);
      renderHook(() => usePinFocus(1, true, () => {}));
      document.body.dispatchEvent(event());
      put('[data-selected="true"]', 900, 944);
      const image = document.createElement('img');
      document.body.append(image);
      image.dispatchEvent(new Event('load'));
      vi.advanceTimersByTime(400);
      expect(scrollBy).not.toHaveBeenCalled();
    }
  );
});
