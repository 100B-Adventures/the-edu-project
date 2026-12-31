import { useEffect, useRef } from 'react';

const WINDOW_ID = 'w-ex';
const LAUNCHER = '[data-testid="edit-rail-explanation"]';

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const scrollParent = (node: HTMLElement): HTMLElement | null => {
  for (
    let up = node.parentElement;
    up && up !== document.body;
    up = up.parentElement
  ) {
    const { overflowY } = window.getComputedStyle(up);
    if (/(auto|scroll)/.test(overflowY) && up.scrollHeight > up.clientHeight)
      return up;
  }
  return null;
};

/**
 * 핀을 열었을 때의 자리 정리: 덮는 해설 창은 잠시 감추고(배치 저장은 건드리지 않는다), 가려진 표식은 보이는 곳으로 스크롤한다.
 * 감춘 동안 학생이 해설을 다시 누르면 해설이 열리고 핀이 닫힌다.
 */
export const usePinFocus = (
  openId: number | null,
  ready: boolean,
  close: () => void
) => {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (openId === null || !ready) return;
    const card = () =>
      document.querySelector<HTMLElement>('[data-testid="solution-pin-card"]');
    const marker = document.querySelector<HTMLElement>(
      `[data-testid="solution-pins"] [data-selected="true"]`
    );
    const bubble = card();
    const sheet = bubble?.dataset.shape === 'sheet';
    let hidden: HTMLElement | null = null;
    const explanation = document.getElementById(WINDOW_ID);
    if (explanation && bubble) {
      const window_ = explanation.getBoundingClientRect();
      const covered =
        sheet ||
        overlaps(window_, bubble.getBoundingClientRect()) ||
        (marker ? overlaps(window_, marker.getBoundingClientRect()) : false);
      if (covered) {
        hidden = explanation;
        explanation.style.display = 'none';
      }
    }
    if (marker) {
      const at = marker.getBoundingClientRect();
      const scroller = scrollParent(marker);
      const area = scroller?.getBoundingClientRect();
      const bar = document
        .querySelector('[data-testid="edit-bottom-bar"]')
        ?.getBoundingClientRect();
      const top = Math.max(0, area?.top ?? 0);
      const bottom = Math.min(
        window.innerHeight,
        area?.bottom ?? window.innerHeight,
        bar && bar.height > 0 ? bar.top : window.innerHeight,
        sheet && bubble
          ? bubble.getBoundingClientRect().top
          : window.innerHeight
      );
      if (at.top < top || at.bottom > bottom) {
        const delta = (at.top + at.bottom) / 2 - (top + bottom) / 2;
        (scroller ?? window).scrollBy?.({ top: delta });
      }
    }
    const reopen = (event: Event) => {
      if (!hidden || !(event.target as Element).closest?.(LAUNCHER)) return;
      event.stopPropagation();
      hidden.style.display = '';
      hidden = null;
      closeRef.current();
    };
    // 감춘 창이 없을 때 해설이 새로 열리면(닫혀 있던 창) 핀을 닫는다.
    const had = Boolean(explanation);
    const opened = new MutationObserver(() => {
      if (!had && document.getElementById(WINDOW_ID)) closeRef.current();
    });
    opened.observe(document.body, { childList: true, subtree: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };
    document.addEventListener('click', reopen, true);
    document.addEventListener('keydown', escape);
    return () => {
      opened.disconnect();
      document.removeEventListener('click', reopen, true);
      document.removeEventListener('keydown', escape);
      if (hidden) hidden.style.display = '';
    };
  }, [openId, ready]);
};
