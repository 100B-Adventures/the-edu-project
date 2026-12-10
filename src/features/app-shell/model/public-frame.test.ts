import { describe, expect, it } from 'vitest';

import {
  buildPublicGnbLinks,
  buildPublicMenuLinks,
  buildPublicTabs,
  isPublicFrameRoute,
} from './public-frame';

const ALL = {
  schedule: true,
  pins: true,
  program: true,
  levelTest: true,
  ebookLibrary: true,
  bestNotes: true,
  declarations: true,
  homeReviews: false,
  homeVideos: false,
  phoneLogin: false,
};

describe('공개 틀 모델 (FDD §19.5)', () => {
  it.each([
    '/',
    '/community',
    '/community/note/3',
    '/courses',
    '/courses/12',
    '/library',
    '/ebook',
    '/consult',
    '/level',
    '/login',
    '/declarations/new',
  ])('T-FRM-02 %s 는 공개 8화면 경로다', (path) => {
    expect(isPublicFrameRoute(path)).toBe(true);
  });

  it.each([
    '/dashboard/student',
    '/study-rooms/3',
    '/courses/12/lessons/4',
    '/mypage',
    '/register',
  ])('T-FRM-03 %s 는 공개 틀 경로가 아니다(거절)', (path) => {
    expect(isPublicFrameRoute(path)).toBe(false);
  });

  it('T-FRM-01 능력이 false 인 전자책·레벨 테스트 항목은 그리지 않는다', () => {
    const links = buildPublicGnbLinks({
      ...ALL,
      ebookLibrary: false,
      levelTest: false,
    });
    expect(links.map((l) => l.label)).toEqual([
      '공부 방법',
      '학생 노트',
      '커뮤니티',
      '58일 프로그램',
      '1:1 수업',
    ]);
    expect(
      buildPublicTabs({ ...ALL, levelTest: false }).map((t) => t.key)
    ).toEqual(['home', 'community', 'ebook', 'login']);
  });

  it('T-FRM-02 햄버거 항목은 탭에 없는 두 진입로다', () => {
    const tabHrefs = buildPublicTabs().map((t) => t.href);
    for (const { href } of buildPublicMenuLinks()) {
      expect(tabHrefs).not.toContain(href);
    }
  });
});

describe('홈 상단 메뉴 시안 3.1.9 (R15-11, home.html:311)', () => {
  it('T-ELM-HM-GNB 공부 방법·학생 노트·책·프로그램·1:1 수업·무료 레벨 테스트 순서, 커뮤니티는 B0-3 예외로 유지', () => {
    expect(buildPublicGnbLinks(ALL).map((l) => l.label)).toEqual([
      '공부 방법',
      '학생 노트',
      '커뮤니티',
      '책·프로그램',
      '1:1 수업',
      '무료 레벨 테스트',
    ]);
  });
});
