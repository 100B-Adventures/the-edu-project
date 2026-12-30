import { describe, expect, it } from 'vitest';

import { isFocusRoute, shellSurfaceFor } from './shell-surface';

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

// 디자인 QA C18: 시안 checkout.html 390 은 위 막대(결제)만 있고 아래 탭 막대가 없다. 위 막대는 그대로다.
describe('T-SHS-2 결제 화면 390 하단 탭 숨김', () => {
  it('/checkout 은 하단 탭만 숨기고 위 막대는 둔다', () => {
    expect(shellSurfaceFor('/checkout').hideTabBar).toBe(true);
    expect(shellSurfaceFor('/checkout').hideTopBar).toBe(false);
  });
  it.each(['/level', '/dashboard/student', '/checkout/done'])(
    '%s 는 하단 탭이 그대로 있다',
    (path) => {
      expect(shellSurfaceFor(path).hideTabBar).toBe(false);
    }
  );
});

// 12-21 결정 ③: 시안 level.html 바탕은 흰색이다. 앱 기본 바탕(갈색 톤 #faf8f5)이 아니라 white 로 그린다.
describe('T-SHS-3 레벨 테스트 바탕은 흰색', () => {
  it('/level 은 white 면이고 /dashboard/student 는 아니다', () => {
    expect(shellSurfaceFor('/level').white).toBe(true);
    expect(shellSurfaceFor('/level/').white).toBe(true);
    expect(shellSurfaceFor('/dashboard/student').white).toBe(false);
  });
});

describe('T-SHS-4 내 서재 바탕은 흰색', () => {
  it('/library 는 white 면이다(시안 library.html)', () => {
    expect(shellSurfaceFor('/library').white).toBe(true);
    expect(shellSurfaceFor('/ebook').white).toBe(false);
  });
});

describe('T-SHS-5 결제 완료 390 하단 탭 숨김(시안 pay-done.html noTabs)', () => {
  it('/pay-done 은 하단 탭만 숨기고 위 막대는 둔다', () => {
    expect(shellSurfaceFor('/pay-done').hideTabBar).toBe(true);
    expect(shellSurfaceFor('/pay-done').hideTopBar).toBe(false);
  });
});
