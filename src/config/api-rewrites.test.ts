import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { buildApiRewrites } from './api-rewrites';

const BACKEND = 'https://backend.example.test/api';

// Next 가 실제로 쓰는 rewrite 해석(load-custom-routes · path-to-regexp · prepareDestination)을 그대로 거친다.
const rewriteOf = async (path: string) => {
  const response = await unstable_getResponseFromNextConfig({
    url: `https://front.example.test${path}`,
    nextConfig: { rewrites: async () => buildApiRewrites(`${BACKEND}/`) },
  });
  return response.headers.get('x-middleware-rewrite');
};

describe('/api/v1 rewrite', () => {
  it.each([
    '/api/v1/admin/auth/impersonate/123',
    '/api/v1/admin/auth/impersonate/exit',
  ])(
    '대신 보기 시작·종료는 BFF 가 처리하도록 넘기지 않는다: %s',
    async (path) => {
      expect(await rewriteOf(path)).toBeNull();
    }
  );

  it.each([
    'admin/members',
    'admin/members/123',
    'admin/auth/login',
    'admin/auth/impersonate',
    'admin/auth/impersonate/123/history',
    'admin/auth/impersonate-logs',
    'public/admin/auth/impersonate/123',
    'study-rooms',
    'teacher/study-rooms/1/lessons/2',
    'member/notifications',
  ])('나머지 경로는 백엔드로 그대로 넘긴다: %s', async (path) => {
    expect(await rewriteOf(`/api/v1/${path}`)).toBe(`${BACKEND}/${path}`);
  });

  it('조회 조건과 인코딩된 값도 그대로 넘긴다', async () => {
    expect(await rewriteOf('/api/v1/files/%ED%95%9C?page=1&size=20')).toBe(
      `${BACKEND}/files/%ED%95%9C?page=1&size=20`
    );
  });

  it('BACKEND_API_URL 이 없으면 rewrite 를 만들지 않는다', () => {
    expect(buildApiRewrites(undefined)).toEqual([]);
    expect(buildApiRewrites('  ')).toEqual([]);
  });

  it('next.config.ts 가 이 규칙을 쓴다', () => {
    const config = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
    expect(config).toContain('buildApiRewrites(process.env.BACKEND_API_URL)');
  });
});
