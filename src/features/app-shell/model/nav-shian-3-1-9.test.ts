import { describe, expect, test } from 'vitest';

import { buildShellNav } from './nav-config';
import { SHELL_CAPABILITIES } from './shell-capabilities';

const labels = (items: { label: string; tabLabel?: string }[], tab = false) =>
  items.map((item) => (tab ? (item.tabLabel ?? item.label) : item.label));

/** 시안 3.1.9 _shell.js NAV 와 한 칸씩 대조(FL-33). 커뮤니티는 회장 요청 B0-3 으로 대시보드에서 뺀다. */
describe('FL-33 역할별 사이드·하단 탭이 시안 3.1.9 NAV 와 같다', () => {
  const base = { sliceOneEnabled: true, capabilities: SHELL_CAPABILITIES };

  test('T-FL33-FREE 혼자 하는 학생: 하단 탭 = 내 학습·노트·N회독·성과·58일 순서', () => {
    const nav = buildShellNav({ ...base, role: 'ROLE_STUDENT', track: 'FREE' });
    expect(labels(nav.tabs, true)).toEqual([
      '내 학습',
      '노트',
      'N회독',
      '성과',
      '58일',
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
