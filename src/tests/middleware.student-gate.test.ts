import { NextRequest } from 'next/server';

import { isStudentGatePath, middleware } from '@/middleware';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const html = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: { accept: 'text/html', ...headers },
  });

describe('비회원 학생 화면 막힘 (PRD AC-90f, M23)', () => {
  beforeAll(() => vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on'));
  afterAll(() => vi.unstubAllEnvs());

  it('T-M23-01 학생 화면 주소는 로그인 화면이 아니라 같은 주소의 막힘 화면으로 이어진다', () => {
    for (const path of [
      '/dashboard/student',
      '/dashboard/student/unit-notes',
      '/dashboard/student/review',
      '/notifications',
      '/mypage',
    ]) {
      expect(isStudentGatePath(path)).toBe(true);
    }
    const response = middleware(html('/dashboard/student/unit-notes'));
    expect(response.status).toBe(200);
    expect(response.headers.get('x-middleware-rewrite')).toContain(
      '/login-required'
    );
    expect(response.headers.get('location')).toBeNull();
  });

  it('T-M23-02 1:1 신청 길목은 "가입하면 선생님께 신청할 수 있어요" 안내를 받는다', () => {
    const response = middleware(html('/dashboard/student/room'));
    expect(response.headers.get('x-middleware-rewrite')).toContain(
      '/login-required?hint=lesson'
    );
  });

  it('T-M23-03 선생님 화면·문서가 아닌 요청은 기존대로 로그인으로 보낸다', () => {
    const teacher = middleware(html('/dashboard/teacher'));
    expect(teacher.status).toBe(307);
    expect(teacher.headers.get('location')).toContain('/login?from=');
    const json = middleware(
      new NextRequest('http://localhost:3000/dashboard/student', {
        headers: { accept: 'application/json' },
      })
    );
    expect(json.status).toBe(307);
  });

  it('T-M23-04 내 학습·58일 진행은 시안의 화면별 안내(gateAnon)를 받는다', () => {
    for (const [path, hint] of [
      ['/dashboard/student', 'today'],
      ['/dashboard/student/program', 'p58'],
    ]) {
      const response = middleware(html(path!));
      expect(response.headers.get('x-middleware-rewrite')).toContain(
        `/login-required?hint=${hint}`
      );
    }
  });

  it('T-M23-05 58일 날 화면은 안내를 붙이지 않는다(시안 p58-day.html:152 에 gateAnon 없음, p58-path.html:247 만 있음)', () => {
    const response = middleware(html('/dashboard/student/program/days/3'));
    const rewrite = response.headers.get('x-middleware-rewrite');
    expect(rewrite).toContain('/login-required');
    expect(rewrite).not.toContain('hint=');
  });
});
