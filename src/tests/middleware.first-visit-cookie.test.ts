import { NextRequest } from 'next/server';

import { firstVisitEntry, middleware } from '@/middleware';
import { afterEach, describe, expect, it, vi } from 'vitest';

const html = { accept: 'text/html,application/xhtml+xml' };
const request = (path: string, headers: Record<string, string> = html) =>
  new NextRequest(`http://localhost:3000${path}`, { headers });

describe('AC-58j 비회원 첫 방문 1차 쿠키', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('T-AC58J-01 비회원이 공개 노트를 처음 열면 서버가 첫 진입 경로(노트 번호)와 시각을 쿠키로 남긴다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'true');
    const response = middleware(request('/community/notes/91'));
    const cookie = response.cookies.get('odk_first');
    expect(cookie).toBeTruthy();
    const value = JSON.parse(decodeURIComponent(cookie!.value));
    expect(value).toMatchObject({ kind: 'PUBLIC_NOTE', noteId: '91' });
    expect(typeof value.at).toBe('string');
  });

  it('T-AC58J-02 거절: 이미 쿠키가 있거나, 로그인한 사람이거나, 문서가 아닌 요청이면 쿠키를 새로 쓰지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'true');
    expect(
      middleware(
        request('/', { ...html, cookie: 'odk_first=%7B%22kind%22%3A%22LANDING%22%7D' })
      ).cookies.get('odk_first')
    ).toBeUndefined();
    expect(
      middleware(request('/', { ...html, cookie: 'Authorization=abc' })).cookies.get('odk_first')
    ).toBeUndefined();
    expect(
      middleware(request('/community', { accept: 'application/json' })).cookies.get('odk_first')
    ).toBeUndefined();
  });

  it('T-AC58J-03 첫 진입 경로 분류: 랜딩·피드·판매·기타, 노트 번호 외 개인정보 없음', () => {
    expect(firstVisitEntry('/')).toEqual({ kind: 'LANDING' });
    expect(firstVisitEntry('/community')).toEqual({ kind: 'PUBLIC_FEED' });
    expect(firstVisitEntry('/checkout')).toEqual({ kind: 'SALES' });
    expect(firstVisitEntry('/mypage')).toEqual({ kind: 'OTHER' });
  });
});
