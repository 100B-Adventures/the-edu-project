import { NextRequest } from 'next/server';

import { middleware } from '@/middleware';
import { afterEach, describe, expect, it, vi } from 'vitest';

const request = (path: string, method = 'GET') =>
  new NextRequest(`http://localhost:3000${path}`, { method });

describe('공개 노트 댓글 middleware 경계', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('T-S2-COMMENT-BFF-01 공개 목록 GET만 통과시키고 쓰기·비공개 API·셸 비활성 페이지는 기존 가드로 보낸다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'false');

    expect(
      middleware(request('/api/v1/mvp-h/public/notes/91/comments')).status
    ).toBe(200);

    for (const guarded of [
      request('/api/v1/mvp-h/public/notes/91/comments', 'POST'),
      request('/api/v1/mvp-h/public/notes/91/comments/21', 'DELETE'),
      request('/api/v1/student/me/basic-info'),
    ]) {
      const response = middleware(guarded);
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/login?from=');
    }

    expect(middleware(request('/community/notes/91')).status).toBe(404);
  });

  it('T-S2-PUBLIC-NOTE-PAGE-01 셸 활성 시 숫자 ID 공개 상세 GET만 비회원에게 연다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'false');
    expect(middleware(request('/community/notes/91')).status).toBe(404);

    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'true');

    expect(middleware(request('/community/notes/91')).status).toBe(200);

    for (const guarded of [
      request('/community/notes/new'),
      request('/community/notes/91/edit'),
      request('/community/notes/not-a-number'),
      request('/community/notes/91', 'POST'),
    ]) {
      const response = middleware(guarded);
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/login?from=');
    }
  });
});
