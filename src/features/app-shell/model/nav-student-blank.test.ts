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

  it('T-NAV-BL-3 제출한 풀이노트 상세는 내 학습이 눌린 줄이고 내 노트는 아니다(디자인 QA C3, 시안 solve.html)', () => {
    const notes = nav.sidebar.find((entry) => entry.label === '내 노트')!;
    const path = '/dashboard/student/solution-notes/88';
    expect(home.match.test(path)).toBe(true);
    expect(notes.match.test(path)).toBe(false);
    expect(notes.match.test('/dashboard/student/unit-notes/4')).toBe(true);
  });
});

describe('#916 문제 풀이 화면의 왼쪽 메뉴 강조(시안 solve.html)', () => {
  const nav = buildShellNav({
    role: 'ROLE_STUDENT',
    roomId: null,
    sliceOneEnabled: true,
  });

  it('T-NAV-BL-4 문제 풀이 경로에서는 내 학습만 눌린 줄이고 결과 화면은 아니다', () => {
    const lit = (path: string) =>
      nav.sidebar
        .filter((entry) => entry.match.test(path))
        .map((entry) => entry.label);
    expect(lit('/open-challenge/4030')).toEqual(['내 학습']);
    expect(lit('/open-challenge/4030/result')).toEqual([]);
  });
});
