import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => [] }),
}));

type Method = 'GET' | 'PUT';

const call = async (method: Method, body?: Uint8Array<ArrayBuffer>) => {
  const route = await import('@/app/api/v1/[...path]/route');
  const { NextRequest } = await import('next/server');
  const path = ['student', 'unit-notes', 'pages', '1', 'versions'];
  const request = new NextRequest(
    `https://dev.d-edu.site/api/v1/${path.join('/')}`,
    { method, body }
  );
  return route[method](request, { params: Promise.resolve({ path }) });
};

describe(
  '시험 항목 NF-MEM 화면 서버는 본문을 풀지 않고 넘긴다',
  { timeout: 30_000 },
  () => {
    beforeEach(() => vi.resetModules());
    afterEach(() => vi.unstubAllGlobals());

    test('뒤쪽 응답이 다 오기 전에 화면으로 흘려보낸다', async () => {
      let backend!: ReadableStreamDefaultController<Uint8Array>;
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          backend = controller;
          controller.enqueue(new TextEncoder().encode('{"data":['));
        },
      });
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async () =>
            new Response(stream, {
              headers: { 'Content-Type': 'application/json' },
            })
        )
      );

      // 본문을 다 읽고 나서야 응답하는 코드는 여기서 멈춘다.
      const response = await call('GET');
      backend.enqueue(new TextEncoder().encode('1]}'));
      backend.close();

      expect(response.headers.get('Content-Type')).toBe('application/json');
      expect(await response.text()).toBe('{"data":[1]}');
    }, 5_000);

    test('본문이 없는 성공 응답은 null 이다', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async () => new Response('', { headers: { 'Content-Length': '0' } })
        )
      );

      expect(await (await call('GET')).text()).toBe('null');
    });

    test('요청 본문의 바이트가 바뀌지 않는다', async () => {
      const fetchMock = vi.fn<
        (url: string, init?: RequestInit) => Promise<Response>
      >(async () => new Response('{}'));
      vi.stubGlobal('fetch', fetchMock);
      const bytes = new Uint8Array([0xff, 0xd8, 0x00, 0x80]);

      await call('PUT', bytes);

      const sent = fetchMock.mock.calls[0]![1]?.body as ArrayBuffer;
      expect(Array.from(new Uint8Array(sent))).toEqual(Array.from(bytes));
    });

    test('길이 헤더 없이 온 빈 성공 응답도 null 이다', async () => {
      const empty = new ReadableStream<Uint8Array>({
        start: (controller) => controller.close(),
      });
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async () =>
            new Response(empty, {
              headers: { 'Content-Type': 'application/json' },
            })
        )
      );

      expect(await (await call('GET')).text()).toBe('null');
    });

    test('JSON 이 아닌 성공 응답(리다이렉트를 따라간 HTML)은 내보내지 않는다', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async () =>
            new Response('<script>alert(1)</script>', {
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
        )
      );

      const response = await call('GET');

      expect(response.headers.get('Content-Type')).toBe('application/json');
      expect(await response.text()).toBe('null');
    });

    test('흘려보내는 성공 응답에도 쿠키 경로 변환과 관리자 복귀 쿠키가 붙는다', async () => {
      const headers = new Headers({ 'Content-Type': 'application/json' });
      headers.append(
        'Set-Cookie',
        'refresh-token=r1; Path=/api/auth/refresh; HttpOnly'
      );
      headers.append(
        'Set-Cookie',
        'admin-return=a1; Path=/api/admin; HttpOnly'
      );
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{"data":1}', { headers }))
      );

      const response = await call('GET');
      const cookies = response.headers.getSetCookie();

      expect(await response.text()).toBe('{"data":1}');
      expect(cookies).toContainEqual(
        expect.stringMatching(
          /^refresh-token=r1; Path=\/api\/v1\/auth\/refresh;/
        )
      );
      expect(cookies).toContainEqual(
        expect.stringMatching(/^admin-return=a1; Path=\/api\/v1\/admin;/)
      );
      expect(cookies).toContainEqual(
        expect.stringMatching(/^admin-impersonating=\d+;/)
      );
    });
  }
);
