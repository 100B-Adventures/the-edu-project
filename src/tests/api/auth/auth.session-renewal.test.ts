import { NextRequest } from 'next/server';

import { middleware } from '@/middleware';
import { safeNextPath } from '@/shared/lib/bff/session';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ORIGIN = 'http://localhost:3000';
const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`${ORIGIN}${path}`, { headers });
const html = { accept: 'text/html' };
const onlyHint = { ...html, cookie: 'odk_session=1' };

const backend = (status: number, setCookies: string[] = []) => {
  const headers = new Headers();
  setCookies.forEach((c) => headers.append('Set-Cookie', c));
  const fetchMock = vi.fn(async () => new Response('{}', { status, headers }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('로그인 쿠키 만료 뒤 미들웨어', () => {
  it.each([
    '/api/v1/auth/refresh',
    '/api/v1/auth/refresh/logout',
    '/api/v1/auth/refresh/clear-session',
  ])('%s 는 로그인 쿠키 없이도 라우트에 닿는다', (path) => {
    const response = middleware(request(path));
    expect(response.headers.get('location')).toBeNull();
    expect(response.status).toBe(200);
  });

  it('화면 이동은 갱신 경로를 한 번 거치고 원래 주소를 넘긴다', () => {
    const response = middleware(request('/dashboard?tab=2', onlyHint));
    const location = new URL(response.headers.get('location')!);
    expect(location.pathname).toBe('/api/v1/auth/refresh');
    expect(location.searchParams.get('next')).toBe('/dashboard?tab=2');
  });

  it('앱 안 이동 요청(Accept 가 화면이 아님)도 갱신 경로를 거친다', () => {
    const response = middleware(
      request('/dashboard/student/room', {
        accept: '*/*',
        cookie: 'odk_session=1',
      })
    );
    expect(new URL(response.headers.get('location')!).pathname).toBe(
      '/api/v1/auth/refresh'
    );
  });

  it('표시 쿠키가 없는 비회원은 예전처럼 로그인 화면으로 간다', () => {
    const response = middleware(request('/dashboard', html));
    expect(new URL(response.headers.get('location')!).pathname).toBe('/login');
  });

  it('API 요청은 로그인 화면이 아니라 401 을 받는다', async () => {
    const response = middleware(request('/api/v1/teacher/study-rooms'));
    expect(response.status).toBe(401);
    expect((await response.json()).code).toBe('SESSION_COOKIE_MISSING');
  });

  it('로그인 쿠키가 있으면 표시 쿠키를 남긴다', () => {
    const response = middleware(
      request('/dashboard', { ...html, cookie: 'Authorization=a' })
    );
    expect(response.headers.getSetCookie().join()).toContain('odk_session=1');
  });
});

describe('갱신 라우트', () => {
  afterEach(() => vi.unstubAllGlobals());

  const call = async (path: string) => {
    const { GET } = await import('@/app/api/v1/auth/refresh/route');
    return GET(request(path, { cookie: 'refresh-token=r' }));
  };

  it.each([200, 401])(
    '화면 이동 갱신은 결과(%s)와 상관없이 원래 주소로 돌려보내고 표시를 지운다',
    async (status) => {
      backend(
        status,
        status === 200 ? ['Authorization=new; Path=/; HttpOnly'] : []
      );
      const response = await call('/api/v1/auth/refresh?next=%2Fdashboard');
      const cookies = response.headers.getSetCookie();

      expect(response.status).toBe(303);
      expect(response.headers.get('location')).toBe('/dashboard');
      expect(cookies.some((c) => c.startsWith('Authorization=new'))).toBe(
        status === 200
      );
      expect(cookies.some((c) => /^odk_session=;.*Max-Age=0/.test(c))).toBe(
        true
      );
    }
  );

  it.each([502, 'network'])(
    '서버가 잠깐 안 되면(%s) 표시를 남기고 잠시 갱신 경로를 건너뛴다',
    async (failure) => {
      if (failure === 'network') {
        vi.stubGlobal(
          'fetch',
          vi.fn(async () => {
            throw new TypeError('fetch failed');
          })
        );
      } else {
        backend(502);
      }
      const response = await call('/api/v1/auth/refresh?next=%2Fdashboard');
      const cookies = response.headers.getSetCookie();

      expect(cookies.some((c) => c.startsWith('odk_session='))).toBe(false);
      expect(
        cookies.some((c) => /^odk_refresh_wait=1;.*Max-Age=30/.test(c))
      ).toBe(true);
      const again = middleware(
        request('/dashboard', {
          ...html,
          cookie: 'odk_session=1; odk_refresh_wait=1',
        })
      );
      expect(new URL(again.headers.get('location')!).pathname).toBe('/login');
    }
  );

  it.each([
    'https://other.example',
    '//other.example',
    '/\\other',
    '/api/v1/x',
  ])('돌아갈 주소 %s 는 첫 화면으로 바꾼다', (next) => {
    expect(safeNextPath(next)).toBe('/');
  });
});

describe('로그아웃', () => {
  afterEach(() => vi.unstubAllGlobals());

  const backendExpiry = [
    'refresh-token=; Path=/api/auth/refresh; Domain=.example.test; Max-Age=0',
  ];

  it.each([
    ['@/app/api/v1/auth/refresh/logout/route', 'POST'],
    ['@/app/api/v1/auth/refresh/clear-session/route', 'GET'],
  ] as const)(
    '%s 는 갱신 쿠키를 두 경로, Domain 유무 모두 만료시킨다',
    async (modulePath, method) => {
      const fetchMock = backend(200, backendExpiry);
      const route = modulePath.includes('clear-session')
        ? await import('@/app/api/v1/auth/refresh/clear-session/route')
        : await import('@/app/api/v1/auth/refresh/logout/route');
      const handler = (route as Record<string, unknown>)[method] as (
        r: NextRequest
      ) => Promise<Response>;

      const response = await handler(
        request('/api/v1/auth/refresh/logout', { cookie: 'refresh-token=r' })
      );
      const cookies = response.headers.getSetCookie();

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/auth/logout'),
        expect.objectContaining({ headers: { Cookie: 'refresh-token=r' } })
      );
      for (const path of ['/api/v1/auth/refresh', '/api/auth/refresh']) {
        for (const domain of [false, true]) {
          expect(
            cookies.some(
              (c) =>
                c.startsWith('refresh-token=;') &&
                c.includes(`Path=${path};`) &&
                c.includes('Max-Age=0') &&
                c.includes('Domain=.example.test') === domain
            )
          ).toBe(true);
        }
      }
      expect(cookies.some((c) => c.startsWith('odk_session=;'))).toBe(true);
    }
  );
});

describe('세션 정리(GET)의 출처 검사', () => {
  const PATHS = [
    '/api/v1/auth/clear-session',
    '/api/v1/auth/refresh/clear-session',
  ];

  it.each(PATHS)('%s 는 다른 사이트에서 온 이동을 막는다', (path) => {
    for (const headers of [
      { referer: 'https://other.example/page' },
      { 'sec-fetch-site': 'cross-site' },
    ] as Record<string, string>[]) {
      expect(middleware(request(path, headers)).status).toBe(403);
    }
  });

  it.each(PATHS)('%s 는 우리 화면의 이동과 직접 입력을 통과시킨다', (path) => {
    for (const headers of [
      { referer: `${ORIGIN}/dashboard`, 'sec-fetch-site': 'same-origin' },
      { 'sec-fetch-site': 'none' },
      {},
    ] as Record<string, string>[]) {
      expect(middleware(request(path, headers)).status).toBe(200);
    }
  });
});
