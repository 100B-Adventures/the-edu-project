import { describe, expect, it } from 'vitest';

import { isFocusRoute } from './shell-surface';

// 회장 12-19 02:48 "하단탭 … 축소해서 집중": 풀이·풀이노트·백지는 390 에서 앱 하단 탭이 없다(시안 solve.html N12).
describe('T-SHS-1 집중 화면(앱 위·아래 막대를 숨기는 경로)', () => {
  it.each([
    '/open-challenge/1707',
    '/open-challenge/4030/',
    '/dashboard/student/solution-notes/88',
    '/dashboard/student/review/blank/12',
  ])('%s 는 집중 화면이다', (path) => {
    expect(isFocusRoute(path)).toBe(true);
  });

  it.each([
    '/dashboard/student',
    '/dashboard/student/review',
    '/dashboard/student/unit-notes',
    '/dashboard/student/solution-notes',
    '/open-challenge',
    '/open-challenge/1707/result',
    null,
  ])('%s 는 집중 화면이 아니라 하단 탭이 그대로 있다', (path) => {
    expect(isFocusRoute(path)).toBe(false);
  });
});
