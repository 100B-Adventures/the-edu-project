import { NextRequest, NextResponse } from 'next/server';

import { serverEnv } from '@/shared/constants/api';
import { applySetCookies } from '@/shared/lib';
import { safeNextPath, sessionHintCookie } from '@/shared/lib/bff/session';

const requestBackendRefresh = (request: NextRequest) => {
  const cookieHeader = request.headers.get('cookie');
  return fetch(`${serverEnv.backendApiUrl}/auth/refresh`, {
    method: 'GET',
    headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
    cache: 'no-store',
  });
};

// 화면 이동 중 로그인 쿠키가 만료된 경우. 성공이든 실패든 원래 주소로 돌려보내고 표시 쿠키를 지운다.
// 표시가 없으면 미들웨어가 다시 여기로 보내지 않으므로 반복 이동이 생기지 않는다.
const refreshAndReturn = async (request: NextRequest, next: string) => {
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: safeNextPath(next), 'Cache-Control': 'no-store' },
  });
  try {
    const refreshResponse = await requestBackendRefresh(request);
    if (refreshResponse.ok) applySetCookies(refreshResponse, response);
  } catch {
    // 서버에 닿지 않으면 로그인 화면 흐름으로 돌아간다.
  }
  response.headers.append('Set-Cookie', sessionHintCookie('expire'));
  return response;
};

export async function GET(request: NextRequest) {
  const next = request.nextUrl.searchParams.get('next');
  if (next !== null) return refreshAndReturn(request, next);

  const refreshResponse = await requestBackendRefresh(request);

  const body =
    refreshResponse.status === 204 ? '' : await refreshResponse.text();
  const response = new NextResponse(body || null, {
    status: refreshResponse.status,
    headers:
      refreshResponse.status === 204
        ? undefined
        : {
            'Content-Type':
              refreshResponse.headers.get('Content-Type') ?? 'text/plain',
          },
  });
  applySetCookies(refreshResponse, response);
  if (refreshResponse.status < 500) {
    response.headers.append(
      'Set-Cookie',
      sessionHintCookie(refreshResponse.ok ? 'set' : 'expire')
    );
  }
  return response;
}
