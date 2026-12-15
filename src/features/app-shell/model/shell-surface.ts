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
];
const NO_TOP_BAR_PATHS: RegExp[] = [
  // 시안 solve.html 은 풀이·풀이노트·백지 다시 풀기 모두 앱 상단 막대 없이 화면 자체 머리 한 줄뿐이다.
  /^\/open-challenge\/\d+\/?$/,
  /^\/dashboard\/student\/solution-notes\/\d+\/?$/,
  /^\/dashboard\/student\/review\/blank\/\d+\/?$/,
];

export const shellSurfaceFor = (pathname: string | null) => ({
  white: WHITE_PATHS.some((pattern) => pattern.test(pathname ?? '')),
  hideTopBar: NO_TOP_BAR_PATHS.some((pattern) => pattern.test(pathname ?? '')),
});
