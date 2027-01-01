import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => [] }),
}));

const call = async (backend: Response) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => backend)
  );
  const route = await import('@/app/api/v1/[...path]/route');
  const { NextRequest } = await import('next/server');
  const path = ['public', 'password-resets'];
  const request = new NextRequest(
    `https://dev.d-edu.site/api/v1/${path.join('/')}`,
    { method: 'POST', body: '{}' }
  );
  return route.POST(request, { params: Promise.resolve({ path }) });
};

const json = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

describe(
  '시험 항목 C22 화면 서버가 Retry-After 를 넘긴다',
  { timeout: 30_000 },
  () => {
    beforeEach(() => vi.resetModules());
    afterEach(() => vi.unstubAllGlobals());

    test('429 의 남은 초를 헤더와 본문 그대로 넘긴다', async () => {
      const body = {
        code: 'PASSWORD_RESET_SEND_LIMITED',
        message: '잠시 뒤에',
        data: { retryAfterSeconds: 42 },
      };
      const response = await call(
        json(429, { status: 429, ...body }, { 'Retry-After': '42' })
      );

      expect(response.status).toBe(429);
      expect(response.headers.get('Retry-After')).toBe('42');
      expect(await response.json()).toEqual(body);
    });

    test('뒤쪽에 없으면 만들지 않고, 다른 헤더는 넘기지 않는다', async () => {
      const response = await call(
        json(400, { code: 'X', message: 'y' }, { 'X-Internal': 'z' })
      );

      expect(response.headers.get('Retry-After')).toBeNull();
      expect(response.headers.get('X-Internal')).toBeNull();
      expect(await response.json()).toEqual({ code: 'X', message: 'y' });
    });

    test('성공 응답은 전과 같다(Retry-After 를 싣지 않는다)', async () => {
      const response = await call(
        json(200, { status: 200, data: null }, { 'Retry-After': '9' })
      );

      expect(response.headers.get('Retry-After')).toBeNull();
      expect(await response.json()).toEqual({ status: 200, data: null });
    });
  }
);
