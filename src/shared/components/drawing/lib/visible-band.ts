import type { PaperSize, VisibleBand } from './photo-geometry';

/** 지금 화면에 보이는 종이 띠(종이 위쪽 기준 px). 스크롤로 일부만 보이면 보이는 만큼만이다. */
export const visibleBand = (
  el: HTMLElement | null,
  paper: PaperSize
): VisibleBand => {
  if (!el) return { top: 0, bottom: paper.h };
  const rect = el.getBoundingClientRect();
  // 위에 붙어 있는 막대가 가린 만큼도 보이는 띠가 아니다(상단 바, 전체 화면의 머리 줄).
  const barBottoms = Array.from(
    document.querySelectorAll('[data-ink-top-bar]'),
    (bar) => bar.getBoundingClientRect()
  )
    .filter((bar) => bar.height > 0 && bar.top < rect.bottom)
    .map((bar) => bar.bottom);
  const top = Math.max(0, Math.max(0, ...barBottoms) - rect.top);
  // 아래에 붙어 있는 도구 막대가 가린 만큼은 보이는 띠가 아니다.
  const barTops = Array.from(
    document.querySelectorAll('[data-ink-bottom-bar]'),
    (bar) => bar.getBoundingClientRect()
  )
    .filter((bar) => bar.height > 0 && bar.top > rect.top)
    .map((bar) => bar.top);
  const bottom = Math.min(
    rect.height,
    Math.min(window.innerHeight, ...barTops) - rect.top
  );
  return bottom > top ? { top, bottom } : { top: 0, bottom: rect.height };
};
