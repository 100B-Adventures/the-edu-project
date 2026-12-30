import { NextRequest } from 'next/server';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => [], get: () => undefined }),
}));

const ADDRESS = 'X-Dedu-Client-Address';
const SECRET = 'X-Dedu-Client-Address-Secret';

const fetchMock = vi.fn();

const incoming = (path: string, headers: Record<string, string>) =>
  new NextRequest(`https://web.example.invalid/api/v1${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: '{}',
  });

const sentHeaders = () => new Headers(fetchMock.mock.calls[0]![1].headers);

const routes = {
  '/public/email-verifications/verify-code': async (req: NextRequest) => {
    const { POST } = await import('@/app/api/v1/[...path]/route');
    return POST(req, {
      params: Promise.resolve({
        path: ['public', 'email-verifications', 'verify-code'],
      }),
    });
  },
  '/auth/login': async (req: NextRequest) => {
    const { POST } = await import('@/app/api/v1/auth/login/route');
    return POST(req);
  },
  '/auth/logout': async (req: NextRequest) => {
    const { POST } = await import('@/app/api/v1/auth/refresh/logout/route');
    return POST(req);
  },
  '/auth/refresh': async (req: NextRequest) => {
    const { GET } = await import('@/app/api/v1/auth/refresh/route');
    return GET(req);
  },
  '/auth/refresh?next': async (req: NextRequest) => {
    const { GET } = await import('@/app/api/v1/auth/refresh/route');
    return GET(
      new NextRequest(`${req.nextUrl.href}?next=%2F`, { headers: req.headers })
    );
  },
  '/auth/clear-session': async (req: NextRequest) => {
    const { GET } = await import(
      '@/app/api/v1/auth/refresh/clear-session/route'
    );
    return GET(req);
  },
};

describe('접속 주소를 뒤쪽 서버에 전달', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(Response.json({ data: null }));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('BACKEND_API_URL', 'http://backend.example.invalid/api');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  describe.each(Object.entries(routes))('%s', (path, call) => {
    it('앞단이 준 주소와 비밀을 붙이고, 사용자가 보낸 같은 이름은 버린다', async () => {
      vi.stubEnv('WEB_CLIENT_ADDRESS_SECRET', 'unit-test-only-value');
      await call(
        incoming(path, {
          'CF-Connecting-IP': '203.0.113.9',
          [ADDRESS]: '192.0.2.1',
          [SECRET]: 'forged',
        })
      );
      expect(sentHeaders().get(ADDRESS)).toBe('203.0.113.9');
      expect(sentHeaders().get(SECRET)).toBe('unit-test-only-value');
    });

    it('비밀이 없으면 아무것도 붙이지 않는다', async () => {
      vi.stubEnv('WEB_CLIENT_ADDRESS_SECRET', '');
      await call(
        incoming(path, {
          'CF-Connecting-IP': '203.0.113.9',
          [ADDRESS]: '192.0.2.1',
          [SECRET]: 'forged',
        })
      );
      expect(sentHeaders().get(ADDRESS)).toBeNull();
      expect(sentHeaders().get(SECRET)).toBeNull();
    });

    it('앞단 주소가 없으면 사용자가 보낸 주소를 대신 쓰지 않는다', async () => {
      vi.stubEnv('WEB_CLIENT_ADDRESS_SECRET', 'unit-test-only-value');
      await call(
        incoming(path, {
          [ADDRESS]: '192.0.2.1',
          'X-Forwarded-For': '192.0.2.2',
        })
      );
      expect(sentHeaders().get(ADDRESS)).toBeNull();
      expect(sentHeaders().get(SECRET)).toBeNull();
    });
  });
});
