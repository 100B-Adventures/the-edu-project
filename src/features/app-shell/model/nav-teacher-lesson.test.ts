import { describe, expect, it } from 'vitest';

import { buildShellNav } from './nav-config';

describe('R7 선생님 사이드바 교무실·수업노트 동시 선택 결함', () => {
  const nav = buildShellNav({
    role: 'ROLE_TEACHER',
    roomId: 760,
    sliceOneEnabled: true,
  });
  const office = nav.sidebar.find((entry) => entry.label === '교무실')!;
  const lesson = nav.sidebar.find((entry) => entry.label === '수업노트')!;

  it('T-NAV-TL-1 수업노트 경로에서는 수업노트만 눌린 줄이 된다', () => {
    const path = '/study-rooms/760/lesson';
    expect(lesson.match.test(path)).toBe(true);
    expect(office.match.test(path)).toBe(false);
  });

  it('T-NAV-TL-2 교무실 탭 경로에서는 교무실만 눌린 줄이 된다', () => {
    for (const tab of ['note', 'homework', 'notice', 'qna']) {
      const path = `/study-rooms/760/${tab}`;
      expect(office.match.test(path)).toBe(true);
      expect(lesson.match.test(path)).toBe(false);
    }
  });
});
