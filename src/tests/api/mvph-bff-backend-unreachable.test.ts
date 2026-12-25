import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => [] }),
}));

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const call = async (method: Method) => {
  const route = await import('@/app/api/v1/[...path]/route');
  const { NextRequest } = await import('next/server');
  const path = ['student', 'solution-notes'];
  const request = new NextRequest(
    `https://dev.d-edu.site/api/v1/${path.join('/')}`,
    { method, body: method === 'GET' ? undefined : '{}' }
  );
  return route[method](request, { params: Promise.resolve({ path }) });
};

/** undici 가 서버에 닿지 못할 때 던지는 모양(2026-12-25 스테이징 로그). */
const fetchFailed = (code: string) =>
  Object.assign(new TypeError('fetch failed'), { cause: { code } });

const ok = () =>
  new Response(JSON.stringify({ status: 200, data: [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

describe(
  '시험 항목 UF-LESSON 화면 서버가 뒤쪽 서버에 못 닿을 때',
  { timeout: 30_000 },
  () => {
    beforeEach(() => {
      vi.resetModules();
      vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    test('BE-1 읽기는 한 번 다시 보내고 성공하면 그 응답을 준다', async () => {
      const fetchMock = vi
        .fn()
        .mockRejectedValueOnce(fetchFailed('UND_ERR_CONNECT_TIMEOUT'))
        .mockImplementation(async () => ok());
      vi.stubGlobal('fetch', fetchMock);
      const response = await call('GET');
      expect(response.status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test('BE-2 읽기가 두 번 다 시간 초과면 504 이고 세 번은 안 보낸다', async () => {
      const fetchMock = vi
        .fn()
        .mockRejectedValue(fetchFailed('UND_ERR_CONNECT_TIMEOUT'));
      vi.stubGlobal('fetch', fetchMock);
      const response = await call('GET');
      expect(response.status).toBe(504);
      expect(await response.json()).toMatchObject({ code: 'BACKEND_TIMEOUT' });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test('BE-3 연결이 거절되면 502 다', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockRejectedValue(fetchFailed('ECONNREFUSED'))
      );
      const response = await call('GET');
      expect(response.status).toBe(502);
      expect(await response.json()).toMatchObject({
        code: 'BACKEND_UNREACHABLE',
      });
    });

    test('BE-5 운영 기록은 한 줄이고 경로를 남기지 않는다', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockRejectedValue(fetchFailed('ECONNREFUSED'))
      );
      await call('GET');
      const lines = vi
        .mocked(process.stderr.write)
        .mock.calls.map(([line]) => String(line))
        .filter((line) => line.includes('BFF_BACKEND_UNREACHABLE'));
      expect(lines).toHaveLength(1);
      expect(lines[0]).not.toContain('solution-notes');
    });

    test.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
      'BE-4 거절: 쓰기 %s 는 두 번 보내지 않는다',
      async (method) => {
        const fetchMock = vi
          .fn()
          .mockRejectedValue(fetchFailed('UND_ERR_CONNECT_TIMEOUT'));
        vi.stubGlobal('fetch', fetchMock);
        const response = await call(method);
        expect(response.status).toBe(504);
        expect(fetchMock).toHaveBeenCalledTimes(1);
      }
    );
  }
);
