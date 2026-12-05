import { NextRequest } from 'next/server';

import { middleware } from '@/middleware';
import { describe, expect, it } from 'vitest';

const request = (path: string, method = 'GET') =>
  new NextRequest(`http://localhost:3000${path}`, { method });

describe('공개 상담 글 반응 middleware 경계 (D-149)', () => {
  it('T-CONSULT-READ-01 좋아요 수·댓글 목록 GET만 비회원에게 열고 쓰기·신고는 로그인 가드로 보낸다', () => {
    for (const open of [
      request('/api/v1/consultation/cases/501/reactions'),
      request('/api/v1/consultation/cases/501/comments'),
    ]) {
      expect(middleware(open).status).toBe(200);
    }

    for (const guarded of [
      request('/api/v1/consultation/cases/501/like', 'PUT'),
      request('/api/v1/consultation/cases/501/comments', 'POST'),
      request('/api/v1/consultation/cases/501/comments/9', 'DELETE'),
      request('/api/v1/consultation/cases/501/reports', 'POST'),
      request('/api/v1/consultation/cases/abc/reactions'),
    ]) {
      const response = middleware(guarded);
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/login?from=');
    }
  });
});
