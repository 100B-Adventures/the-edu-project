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
      '자기선언'
    );
    expect(shellTitleForPath('/dashboard/teacher/best', 'ROLE_TEACHER')).toBe(
      '이번 주 베스트'
    );
  });

  test('T-DR05-NAV 선생님 하단 탭 넷째 글자는 "베스트", 사이드바는 "이번 주 베스트"를 유지한다', () => {
    const teacher = buildShellNav({
      role: 'ROLE_TEACHER',
      roomId: 7,
      sliceOneEnabled: true,
      capabilities,
    });
    const best = teacher.tabs.find((item) => item.key === 'best');
    expect(best?.tabLabel).toBe('베스트');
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
