import { useEffect, useRef } from 'react';

const WINDOW_ID = 'w-ex';
const CARD = '[data-testid="solution-pin-card"]';
const MARKER = '[data-testid="solution-pins"] [data-selected="true"]';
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

/** 열린 핀의 표식이 막대나 아래 시트에 가려졌으면 보이는 곳 가운데로 스크롤한다. */
const reveal = () => {
  const marker = document.querySelector<HTMLElement>(MARKER);
  if (!marker) return;
  const bubble = document.querySelector<HTMLElement>(CARD);
  const sheet = bubble?.dataset.shape === 'sheet';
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
    sheet && bubble ? bubble.getBoundingClientRect().top : window.innerHeight
  );
  if (at.top < top || at.bottom > bottom) {
    const delta = (at.top + at.bottom) / 2 - (top + bottom) / 2;
    (scroller ?? window).scrollBy?.({ top: delta });
  }
};

/**
 * 핀을 열었을 때의 자리 정리: 덮는 해설 창은 잠시 감추고(배치 저장은 건드리지 않는다), 가려진 표식은 보이는 곳으로 스크롤한다.
 * 감춘 동안 학생이 해설을 다시 누르면 해설이 열리고 핀이 닫힌다.
 * layout 은 풀이 그림 상자의 자리다. 주소로 열면 그림이 늦게 떠 자리가 바뀌므로, 바뀔 때마다 표식이 보이는지 다시 본다.
 */
export const usePinFocus = (
  openId: number | null,
  ready: boolean,
  close: () => void,
  layout = ''
) => {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (openId === null || !ready) return;
    const marker = document.querySelector<HTMLElement>(MARKER);
    const bubble = document.querySelector<HTMLElement>(CARD);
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
  // 해설 창을 접는 효과 뒤에 둔다. 사진이 늦게 뜨면 자리가 또 바뀌어 다시 본다.
  useEffect(() => {
    if (openId === null || !ready) return;
    reveal();
    // 좁은 화면은 스크롤하면 아래 막대와 시트도 올라와 다시 덮는다. 자리를 잡은 뒤 한 번 더 본다.
    const again = window.setTimeout(reveal, 300);
    document.addEventListener('load', reveal, true);
    return () => {
      window.clearTimeout(again);
      document.removeEventListener('load', reveal, true);
    };
  }, [openId, ready, layout]);
};
