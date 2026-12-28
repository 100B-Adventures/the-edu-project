import { describe, expect, it } from 'vitest';

import { buildShellNav } from './nav-config';
import { SHELL_CAPABILITIES } from './shell-capabilities';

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

describe('R3 lesson.teacher 1:1 수업 신청 화면 왼쪽 메뉴', () => {
  it("T-NAV-LT-1 무료 학생의 스터디룸은 선생님 수업 신청(/teachers/..) 경로에서 눌린 줄이다(시안 lesson-teacher.html cur:'t-lesson')", () => {
    const nav = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'FREE',
      roomId: null,
      sliceOneEnabled: true,
    } as Parameters<typeof buildShellNav>[0]);
    const room = nav.sidebar.find((entry) => entry.label === '스터디룸')!;
    expect(room.match.test('/teachers/12')).toBe(true);
    expect(room.match.test('/list/teachers')).toBe(false);
    expect(room.match.test('/dashboard/student/room')).toBe(true);
  });

  it('T-NAV-CK-1 결제(/checkout)에서는 왼쪽 메뉴 레벨 테스트가 눌린 줄이다(시안 활성)', () => {
    const nav = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'FREE',
      roomId: null,
      sliceOneEnabled: true,
      capabilities: { ...SHELL_CAPABILITIES, levelTest: true },
    } as unknown as Parameters<typeof buildShellNav>[0]);
    const level = nav.sidebar.find((entry) => entry.label === '레벨 테스트');
    expect(level).toBeDefined();
    expect(level!.match.test('/checkout')).toBe(true);
    expect(level!.match.test('/library')).toBe(false);
  });
});
