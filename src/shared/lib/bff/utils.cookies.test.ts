import { NextResponse } from 'next/server';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { applySetCookies } from './utils.cookies';

describe('refresh-token Path 를 BFF 경로로 교정', () => {
  // 2026-08-07 브라우저 검사에서 관측: 백엔드가 Path=/api/auth/refresh 로 발급하는데
  // 브라우저는 BFF 의 /api/v1/auth/refresh 를 부른다. 경로가 어긋나면 쿠키가 전송되지
  // 않아 세션 갱신이 항상 실패하고, 접근 토큰 만료 시 사용자가 로그아웃된다.
  it('백엔드 refresh-token 의 Path 를 /api/v1/auth/refresh 로 바꾼다', () => {
    const source = new Response(null, {
      headers: {
        'Set-Cookie':
          'refresh-token=abc; Path=/api/auth/refresh; Max-Age=604800; HttpOnly; Secure; SameSite=None',
      },
    });
    const target = new NextResponse(null);

    applySetCookies(source, target);

    const cookies = target.headers.getSetCookie();
    expect(
      cookies.some(
        (c) =>
          c.startsWith('refresh-token=') &&
          c.includes('Path=/api/v1/auth/refresh')
      )
    ).toBe(true);
    expect(cookies.some((c) => c.includes('Path=/api/auth/refresh;'))).toBe(
      false
    );
  });

  it('다른 쿠키의 Path 는 건드리지 않는다', () => {
    const source = new Response(null, {
      headers: { 'Set-Cookie': 'Authorization=xyz; Path=/; HttpOnly' },
    });
    const target = new NextResponse(null);

    applySetCookies(source, target);

    expect(
      target.headers.getSetCookie().some((c) => c.includes('Path=/;'))
    ).toBe(true);
  });
});

describe('BFF_STRIP_SECURE_FOR_LOCAL: 로컬 걷기 서버에서만 세션 쿠키를 http 에 저장', () => {
  afterEach(() => vi.unstubAllEnvs());
  const apply = () => {
    const source = new Response(null, {
      headers: {
        'Set-Cookie':
          'Authorization=abc; Path=/; Domain=.hongong.today; HttpOnly; Secure; SameSite=NONE',
      },
    });
    const target = new NextResponse(null);
    applySetCookies(source, target);
    return target.headers.getSetCookie().join('\n');
  };

  it('T-COOKIE-LOCAL-1 변수가 없으면 production 에서 Domain·Secure 를 그대로 둔다', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://example.com');
    const out = apply();
    expect(out).toMatch(/Domain=\.hongong\.today/);
    expect(out).toMatch(/Secure/);
  });

  it("T-COOKIE-LOCAL-2 변수가 '1' 이면 production 이어도 Domain·Secure 를 뗀다", () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://example.com');
    vi.stubEnv('BFF_STRIP_SECURE_FOR_LOCAL', '1');
    const out = apply();
    expect(out).not.toMatch(/Domain=/i);
    expect(out).not.toMatch(/Secure/i);
    expect(out).toMatch(/SameSite=Lax/i);
  });

  it("T-COOKIE-LOCAL-3 변수가 '0' 이면 켜지지 않는다", () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://example.com');
    vi.stubEnv('BFF_STRIP_SECURE_FOR_LOCAL', '0');
    expect(apply()).toMatch(/Secure/);
  });
});
