import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => [] }),
}));

describe('MVP-H S5/S6 BFF 게스트 소유권 계약', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  test('T-LT-BFF X-Guest-Token을 문제 조회 백엔드 요청에 그대로 전달한다', async () => {
    const fetchMock = vi.fn<
      (input: string | URL | Request, init?: RequestInit) => Promise<Response>
    >(
      async () =>
        new Response(
          JSON.stringify({
            status: 200,
            message: '성공입니다.',
            data: { testId: 41, problems: [] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
    );
    vi.stubGlobal('fetch', fetchMock);
    const route = await import('@/app/api/v1/[...path]/route');
    const { NextRequest } = await import('next/server');
    const request = new NextRequest(
      'https://dev.d-edu.site/api/v1/public/level-tests/41/problems',
      {
        headers: { 'X-Guest-Token': 'local-guest-level-20261128' },
      }
    );

    await route.GET(request, {
      params: Promise.resolve({
        path: ['public', 'level-tests', '41', 'problems'],
      }),
    });

    const sent = fetchMock.mock.calls[0]![1]?.headers as Record<string, string>;
    expect(sent['X-Guest-Token']).toBe('local-guest-level-20261128');
  });

  test('T-LT-BFF 토큰 없는 요청에는 게스트 헤더를 새로 만들지 않는다', async () => {
    const fetchMock = vi.fn<
      (input: string | URL | Request, init?: RequestInit) => Promise<Response>
    >(
      async () =>
        new Response(JSON.stringify({ status: 200, data: {} }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
    );
    vi.stubGlobal('fetch', fetchMock);
    const route = await import('@/app/api/v1/[...path]/route');
    const { NextRequest } = await import('next/server');
    const request = new NextRequest(
      'https://dev.d-edu.site/api/v1/public/library'
    );

    await route.GET(request, {
      params: Promise.resolve({ path: ['public', 'library'] }),
    });

    const sent = fetchMock.mock.calls[0]![1]?.headers as Record<string, string>;
    expect('X-Guest-Token' in sent).toBe(false);
  });
});
