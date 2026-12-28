/**
 * 시안 screens/*.html 의 body 바탕에 맞춘 앱 틀 바탕(회장 지적 12-11: 내 노트·노트 쓰기가 시안은 흰색인데 앱은 베이지).
 * notes.html·solve.html(쓰기)·review.html·perf.html 은 흰색, note-view.html 은 베이지(#f3f0eb)다.
 * 노트 쓰기는 노트 상세의 빈 노트 상태라(D-162) 노트 상세처럼 베이지 바탕에 앱 상단 막대가 있다.
 */
const WHITE_PATHS: RegExp[] = [
  /^\/dashboard\/student\/unit-notes\/?$/,
  /^\/dashboard\/student\/review(\/|$)/,
  /^\/open-challenge\/\d+\/?$/,
  /^\/dashboard\/student\/solution-notes\/\d+\/?$/,
  /^\/dashboard\/student\/performance(\/|$)/,
  /^\/learning\/?$/,
  // 시안 level.html 은 body 가 흰색이다(#fff, 세 폭 그림 실측). 앱 기본 바탕 #faf8f5(--system-background)가 갈색으로 보였다.
  /^\/level\/?$/,
  // 시안 library.html 도 body 가 흰색이다.
  /^\/library\/?$/,
];
const NO_TOP_BAR_PATHS: RegExp[] = [
  // 시안 solve.html 은 풀이·풀이노트·백지 다시 풀기 모두 앱 상단 막대 없이 화면 자체 머리 한 줄뿐이다.
  /^\/open-challenge\/\d+\/?$/,
  /^\/dashboard\/student\/solution-notes\/\d+\/?$/,
  /^\/dashboard\/student\/review\/blank\/\d+\/?$/,
];

/** 시안 checkout.html·pay-done.html 390(noTabs): 위 막대는 있고 아래 탭 막대는 없다(결제는 한 화면으로 끝까지 가는 흐름). */
const NO_TAB_BAR_PATHS: RegExp[] = [/^\/checkout\/?$/, /^\/pay-done\/?$/];

export const shellSurfaceFor = (pathname: string | null) => ({
  white: WHITE_PATHS.some((pattern) => pattern.test(pathname ?? '')),
  hideTopBar: NO_TOP_BAR_PATHS.some((pattern) => pattern.test(pathname ?? '')),
  hideTabBar: NO_TAB_BAR_PATHS.some((pattern) => pattern.test(pathname ?? '')),
});

/**
 * 시안 solve.html 390(N12, 회장 12-19 02:48 "하단탭 … 축소해서 집중"): 풀이·풀이노트·백지 다시 풀기는
 * 앱 위·아래 막대 없이 쓰기 도구가 맨 아래다. 이 경로들만 1023 이하 앱 크롬(상단 바·하단 탭)을 숨긴다.
 */
const FOCUS_PATHS: RegExp[] = [
  /^\/open-challenge\/[^/]+\/?$/,
  /^\/dashboard\/student\/solution-notes\/\d+\/?$/,
  /^\/dashboard\/student\/review\/blank\/\d+\/?$/,
];

export const isFocusRoute = (pathname: string | null) =>
  FOCUS_PATHS.some((pattern) => pattern.test(pathname ?? ''));
