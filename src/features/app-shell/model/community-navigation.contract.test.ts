import { describe, expect, test } from 'vitest';

import { buildShellNav } from './nav-config';
import { shellTitleForPath } from './shell-title';

const capabilities = {
  schedule: true,
  pins: true,
  phoneLogin: false,
  levelTest: false,
  ebookLibrary: true,
  program: true,
  bestNotes: true,
  declarations: true,
  homeReviews: false,
  homeVideos: false,
};

describe('MVP-H S2 커뮤니티 탐색 계약', () => {
  test('T-S2-NAV-01 D-154 학생·선생님 사이드바와 하단 탭에서 커뮤니티를 뺀다(공개 GNB 로 간다)', () => {
    const student = buildShellNav({
      role: 'ROLE_STUDENT',
      sliceOneEnabled: false,
      capabilities,
    });
    const teacher = buildShellNav({
      role: 'ROLE_TEACHER',
      sliceOneEnabled: false,
      capabilities,
    });

    expect(student.sidebar.map((item) => item.label)).not.toContain('커뮤니티');
    expect(student.tabs.map((item) => item.label)).not.toContain('커뮤니티');
    expect(teacher.sidebar.map((item) => item.label)).toContain(
      '이번 주 베스트'
    );
    expect(teacher.sidebar.map((item) => item.label)).not.toContain('커뮤니티');
    expect(teacher.tabs.map((item) => item.label)).not.toContain('커뮤니티');
  });

  test('T-S2-NAV-02 경로별 상단 제목에 역할 문맥을 보존한다', () => {
    expect(shellTitleForPath('/community', 'ROLE_STUDENT')).toBe('커뮤니티');
    expect(shellTitleForPath('/declarations/new', 'ROLE_STUDENT')).toBe(
      '커뮤니티'
    );
    expect(shellTitleForPath('/study-rooms/3', 'ROLE_TEACHER')).toBe('');
    expect(shellTitleForPath('/study-rooms/3/note', 'ROLE_TEACHER')).toBe('');
    expect(shellTitleForPath('/study-rooms/3/member', 'ROLE_TEACHER')).toBe(
      '교무실'
    );
    expect(shellTitleForPath('/study-rooms/3/lesson', 'ROLE_TEACHER')).toBe(
      '수업노트'
    );
    expect(shellTitleForPath('/dashboard/teacher/best', 'ROLE_TEACHER')).toBe(
      '이번 주 베스트'
    );
  });

  test('T-DR05-NAV 선생님 하단 탭은 시안 3.1.9 의 5칸(홈·학생·교무실·수업노트·프로필)이고, 베스트는 사이드바 "이번 주 베스트"로 간다(R12 F05)', () => {
    const teacher = buildShellNav({
      role: 'ROLE_TEACHER',
      roomId: 7,
      sliceOneEnabled: true,
      capabilities,
    });
    expect(teacher.tabs.map((item) => item.tabLabel ?? item.label)).toEqual([
      '홈',
      '학생',
      '교무실',
      '수업노트',
      '프로필',
    ]);
    const best = teacher.sidebar.find((item) => item.key === 'best');
    expect(best?.label).toBe('이번 주 베스트');
    expect(teacher.sidebar.map((item) => item.label)).toContain(
      '이번 주 베스트'
    );
  });

  test('T-S2-NAV-03 공개 피드 능력이 꺼지면 죽은 커뮤니티 링크를 만들지 않는다', () => {
    const nav = buildShellNav({
      role: 'ROLE_STUDENT',
      sliceOneEnabled: false,
      capabilities: { ...capabilities, bestNotes: false },
    });

    expect(nav.sidebar.map((item) => item.label)).not.toContain('커뮤니티');
  });
});
