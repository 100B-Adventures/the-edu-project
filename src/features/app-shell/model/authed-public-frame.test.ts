import { describe, expect, it } from 'vitest';

import { buildPublicTabs, isAuthedPublicFrameRoute } from './public-frame';

describe('D-154 로그인 상태의 공개 틀', () => {
  it('홈·커뮤니티·노트 상세·프로그램·전자책·상담은 공개 GNB 틀로 본다', () => {
    for (const path of [
      '/',
      '/community',
      '/community/notes/12',
      '/courses',
      '/ebook',
      '/consult',
    ]) {
      expect(isAuthedPublicFrameRoute(path)).toBe(true);
    }
  });

  it('대시보드·작성 화면은 공개 틀이 아니다(대시보드 사이드바 유지)', () => {
    for (const path of [
      '/dashboard/student',
      '/community/notes/new',
      '/mypage',
      '/library',
    ]) {
      expect(isAuthedPublicFrameRoute(path)).toBe(false);
    }
  });

  it('아래 탭 마지막 칸이 비회원은 로그인, 학생은 내 학습, 선생님은 교무실이다', () => {
    const last = (role?: 'ROLE_STUDENT' | 'ROLE_TEACHER') =>
      buildPublicTabs(undefined, role).at(-1);
    expect(last()).toMatchObject({ label: '로그인', href: '/login' });
    expect(last('ROLE_STUDENT')).toMatchObject({
      label: '내 학습',
      href: '/dashboard/student',
    });
    expect(last('ROLE_TEACHER')).toMatchObject({
      label: '교무실',
      href: '/dashboard/teacher',
    });
  });
});
