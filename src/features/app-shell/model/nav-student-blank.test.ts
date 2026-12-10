import { describe, expect, it } from 'vitest';

import { buildShellNav } from './nav-config';

describe('QA C-7 백지 다시 풀기의 왼쪽 메뉴 강조(시안 solve.html)', () => {
  const nav = buildShellNav({
    role: 'ROLE_STUDENT',
    roomId: null,
    sliceOneEnabled: true,
  });
  const home = nav.sidebar.find((entry) => entry.label === '내 학습')!;
  const review = nav.sidebar.find((entry) => entry.label === 'N회독')!;

  it('T-NAV-BL-1 백지 풀이 경로에서는 내 학습만 눌린 줄이다', () => {
    const path = '/dashboard/student/review/blank/501';
    expect(home.match.test(path)).toBe(true);
    expect(review.match.test(path)).toBe(false);
  });

  it('T-NAV-BL-2 N회독 첫 화면은 그대로 N회독이 눌린 줄이다', () => {
    const path = '/dashboard/student/review';
    expect(review.match.test(path)).toBe(true);
    expect(home.match.test(path)).toBe(false);
  });
});
