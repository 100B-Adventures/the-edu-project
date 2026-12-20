/**
 * FDD SH6: 상세 화면 머리의 뒤로 버튼(시안 3.1.9 screens 의 Shell.mount back: note-view·p58-day·t-student·library·checkout·lesson-teacher).
 * 목록·홈은 뒤로가 없고, 한 단계 안으로 들어간 화면만 켠다.
 */
const BACK_PATHS: RegExp[] = [
  /^\/dashboard\/student\/unit-notes\/\d+/,
  /^\/dashboard\/student\/program\/days\/\d+/,
  /^\/dashboard\/teacher\/students\/\d+/,
  /^\/library(\/|$)/,
  /^\/lesson(\/|$)/,
  /^\/teachers(\/|$)/,
  /^\/checkout(\/|$)/,
  // 시안 3.1.9 day.noti: 알림 머리도 뒤로 화살표 + "알림".
  /^\/notifications\/?$/,
];

export const showBackFor = (pathname: string): boolean =>
  BACK_PATHS.some((pattern) => pattern.test(pathname));
