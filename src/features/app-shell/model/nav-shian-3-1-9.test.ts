import { describe, expect, test } from 'vitest';

import { buildShellNav } from './nav-config';
import { SHELL_CAPABILITIES } from './shell-capabilities';

const labels = (items: { label: string; tabLabel?: string }[], tab = false) =>
  items.map((item) => (tab ? (item.tabLabel ?? item.label) : item.label));

/** 시안 3.1.9 _shell.js NAV 와 한 칸씩 대조(FL-33). 커뮤니티는 회장 요청 B0-3 으로 대시보드에서 뺀다. */
describe('FL-33 역할별 사이드·하단 탭이 시안 3.1.9 NAV 와 같다', () => {
  const base = { sliceOneEnabled: true, capabilities: SHELL_CAPABILITIES };

  test('T-FL33-FREE 혼자 하는 학생: 하단 탭 = 내 학습·노트·N회독·성과·레벨 테스트 순서', () => {
    const nav = buildShellNav({ ...base, role: 'ROLE_STUDENT', track: 'FREE' });
    expect(labels(nav.tabs, true)).toEqual([
      '내 학습',
      '노트',
      'N회독',
      '성과',
      '레벨 테스트',
    ]);
    expect(labels(nav.sidebar)).toEqual([
      '내 학습',
      '스터디룸',
      '내 노트',
      'N회독',
      '내 성과',
      '레벨 테스트',
      '전자책',
    ]);
  });

  test('T-FL33-PAID 58일 학생: 하단 탭 = 내 학습·58일·교무실·노트·N회독', () => {
    const nav = buildShellNav({
      ...base,
      role: 'ROLE_STUDENT',
      track: 'PAID',
      roomId: 7,
    });
    expect(labels(nav.tabs, true)).toEqual([
      '내 학습',
      '58일',
      '교무실',
      '노트',
      'N회독',
    ]);
    expect(labels(nav.sidebar)).toEqual([
      '내 학습',
      '58일 진행',
      '교무실',
      '내 노트',
      'N회독',
      '내 성과',
      '레벨 테스트',
      '전자책',
    ]);
  });

  test('T-FL33-ONE 1:1 학생: 하단 탭 = 내 학습·스터디룸·노트·N회독·성과', () => {
    const nav = buildShellNav({
      ...base,
      role: 'ROLE_STUDENT',
      track: 'ONE',
      roomId: 7,
    });
    expect(labels(nav.tabs, true)).toEqual([
      '내 학습',
      '스터디룸',
      '노트',
      'N회독',
      '성과',
    ]);
  });

  test('T-FL33-TEACHER 선생님: 사이드 = 선생님 홈·내 프로필·학생 현황·교무실·수업노트·이번 주 베스트', () => {
    const nav = buildShellNav({ ...base, role: 'ROLE_TEACHER', roomId: 7 });
    expect(labels(nav.sidebar)).toEqual([
      '선생님 홈',
      '내 프로필',
      '학생 현황',
      '교무실',
      '수업노트',
      '이번 주 베스트',
    ]);
    expect(labels(nav.tabs, true)).toEqual([
      '홈',
      '학생',
      '교무실',
      '수업노트',
      '프로필',
    ]);
    expect(labels(nav.sidebar)).not.toContain('커뮤니티');
  });
});

/** 시안 3.1.9 cur 값: pay-done='level', lesson-teacher='t-lesson'. 서재는 시안(notes)과 달리 누른 '전자책' 이 켜진다. */
describe('시안 3.1.9 화면별 현재 위치 강조', () => {
  const base = { sliceOneEnabled: true, capabilities: SHELL_CAPABILITIES };
  const lit = (
    track: 'FREE' | 'PAID' | 'ONE',
    path: string,
    where: 'sidebar' | 'tabs' = 'sidebar'
  ) =>
    buildShellNav({ ...base, role: 'ROLE_STUDENT', track, roomId: 7 })
      [where].filter((item) => item.match.test(path))
      .map((item) => item.label);

  test.each(['FREE', 'PAID', 'ONE'] as const)(
    'T-379-NAV-1 %s: 내 서재·전자책은 전자책만 켜지고 내 노트 탭은 안 켜진다',
    (track) => {
      expect(lit(track, '/library')).toEqual(['전자책']);
      expect(lit(track, '/library/3/chapters/1')).toEqual(['전자책']);
      expect(lit(track, '/ebook')).toEqual(['전자책']);
      expect(lit(track, '/library', 'tabs')).toEqual([]);
    }
  );

  test('T-379-NAV-2 결제·결제 완료는 레벨 테스트만 켜진다', () => {
    expect(lit('FREE', '/checkout')).toEqual(['레벨 테스트']);
    expect(lit('FREE', '/pay-done')).toEqual(['레벨 테스트']);
  });

  test('T-379-NAV-3 1:1 수업 신청은 무료·1:1 학생의 스터디룸만 켜지고 58일 교무실은 안 켜진다', () => {
    expect(lit('FREE', '/teachers/seongjin')).toEqual(['스터디룸']);
    expect(lit('ONE', '/teachers/seongjin')).toEqual(['스터디룸']);
    expect(lit('ONE', '/study-rooms/7/lesson')).toEqual(['스터디룸']);
    expect(lit('PAID', '/teachers/seongjin')).toEqual([]);
    expect(lit('FREE', '/list/teachers')).toEqual([]);
  });

  test('T-379-NAV-4 다른 화면의 강조는 그대로다', () => {
    expect(lit('FREE', '/dashboard/student')).toEqual(['내 학습']);
    expect(lit('FREE', '/dashboard/student/unit-notes')).toEqual(['내 노트']);
    expect(lit('FREE', '/level')).toEqual(['레벨 테스트']);
    expect(lit('FREE', '/dashboard/student/room')).toEqual(['스터디룸']);
  });
});
