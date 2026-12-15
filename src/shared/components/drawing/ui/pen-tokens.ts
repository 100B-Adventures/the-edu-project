/**
 * 펜 색·굵기 상수 한 곳. 펜 색과 굵기 창(PenOptionsPopover)과 그림 패드(SolutionDrawingPad)가 여기서만 읽는다.
 * 근거: 시안 solve.html 의 .penpop(254~258줄 스타일, 597~600줄 색 버튼 data-c) — 색 3(검정 #1d1f23 · 회색 #8a9099 · 주황 #e24a1b),
 * 굵기 2(가늘게 2 · 중간 4). 시안에 없는 색·굵기는 두지 않는다(D-162).
 * 획에 색 값을 그대로 저장하고 캔버스에 그리므로 클래스 토큰이 아니라 값 상수다.
 * 주황은 globals.css 의 --odok-acc 와 같은 값이다.
 */
export const PAD_COLORS = ['#1d1f23', '#8a9099', '#e24a1b'] as const;
export const PAD_COLOR_NAMES: Record<(typeof PAD_COLORS)[number], string> = {
  '#1d1f23': '검정',
  '#8a9099': '회색',
  '#e24a1b': '주황',
};

export const PEN_SIZES = [2, 4] as const;
export const PEN_SIZE_NAMES: Record<(typeof PEN_SIZES)[number], string> = {
  2: '가늘게',
  4: '중간',
};

/** 굵기 버튼 안 점의 지름(px). 시안 .penpop 굵기 점은 굵기 × 2 + 2. */
export const penDotDiameter = (size: number) => size * 2 + 2;
