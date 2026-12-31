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

const rectOf = (testId: string) =>
  document.querySelector(`[data-testid="${testId}"]`)?.getBoundingClientRect();

/**
 * 열린 핀의 표식과 말풍선이 머리줄·아래 막대·아래 시트에 가려졌으면 둘이 함께 보이게 스크롤한다.
 * 이미 다 보이면 그대로 둔다. 둘이 한 화면에 안 들어가면 표식을 가운데에 둔다.
 */
const reveal = () => {
  const marker = document.querySelector<HTMLElement>(MARKER);
  if (!marker) return;
  const card = document.querySelector<HTMLElement>(CARD);
  const sheet = card?.dataset.shape === 'sheet';
  const at = marker.getBoundingClientRect();
  const bubble = card && !sheet ? card.getBoundingClientRect() : null;
  const need = {
    top: Math.min(at.top, bubble?.top ?? at.top),
    bottom: Math.max(at.bottom, bubble?.bottom ?? at.bottom),
  };
  const scroller = scrollParent(marker);
  const area = scroller?.getBoundingClientRect();
  const bar = rectOf('edit-bottom-bar');
  const top = Math.max(
    0,
    area?.top ?? 0,
    rectOf('edit-shell-header')?.bottom ?? 0
  );
  const bottom = Math.min(
    window.innerHeight,
    area?.bottom ?? window.innerHeight,
    bar && bar.height > 0 ? bar.top : window.innerHeight,
    sheet && card ? card.getBoundingClientRect().top : window.innerHeight
  );
  if (need.top >= top && need.bottom <= bottom) return;
  const target = need.bottom - need.top <= bottom - top ? need : at;
  const delta = (target.top + target.bottom) / 2 - (top + bottom) / 2;
  (scroller ?? window).scrollBy?.({ top: delta });
};

const SCROLL_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
];

/** 학생이 손으로 화면을 움직였는지 듣는다(휠, 손가락 끌기, 자판, 스크롤 막대 잡기). */
const onHandScroll = (moved: () => void) => {
  const key = (event: KeyboardEvent) => {
    if (SCROLL_KEYS.includes(event.key)) moved();
  };
  const press = (event: Event) => {
    const node = event.target as HTMLElement;
    // 스크롤 막대를 잡으면 누른 대상이 스크롤 칸 자신이다.
    if (node.scrollHeight > node.clientHeight) moved();
  };
  const options = { capture: true, passive: true };
  document.addEventListener('wheel', moved, options);
  document.addEventListener('touchmove', moved, options);
  document.addEventListener('pointerdown', press, options);
  document.addEventListener('keydown', key, true);
  return () => {
    document.removeEventListener('wheel', moved, options);
    document.removeEventListener('touchmove', moved, options);
    document.removeEventListener('pointerdown', press, options);
    document.removeEventListener('keydown', key, true);
  };
};

/**
 * 핀을 열었을 때의 자리 정리: 덮는 해설 창은 잠시 감추고(배치 저장은 건드리지 않는다), 가려진 표식은 보이는 곳으로 스크롤한다.
 * 감춘 동안 학생이 해설을 다시 누르면 해설이 열리고 핀이 닫힌다.
 * 학생이 손으로 스크롤한 뒤에는 그 핀이 열려 있는 동안 다시 끌어오지 않는다.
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
  const handMoved = useRef(false);
  useEffect(() => {
    handMoved.current = false;
    if (openId === null) return;
    return onHandScroll(() => (handMoved.current = true));
  }, [openId]);
  // 해설 창을 접는 효과 뒤에 둔다. 사진이 늦게 뜨면 자리가 또 바뀌어 다시 본다.
  useEffect(() => {
    if (openId === null || !ready) return;
    const follow = () => {
      if (!handMoved.current) reveal();
    };
    follow();
    // 좁은 화면은 스크롤하면 아래 막대와 시트도 올라와 다시 덮는다. 자리를 잡은 뒤 한 번 더 본다.
    const again = window.setTimeout(follow, 300);
    document.addEventListener('load', follow, true);
    return () => {
      window.clearTimeout(again);
      document.removeEventListener('load', follow, true);
    };
  }, [openId, ready, layout]);
};
