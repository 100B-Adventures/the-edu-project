import { NextRequest, NextResponse } from 'next/server';

import { serverEnv } from '@/shared/constants/api';
import { applySetCookies } from '@/shared/lib';
import { clientAddressHeaders } from '@/shared/lib/bff/client-address';
import {
  refreshWaitCookie,
  safeNextPath,
  sessionHintCookie,
} from '@/shared/lib/bff/session';

const requestBackendRefresh = (request: NextRequest) => {
  const cookieHeader = request.headers.get('cookie');
  return fetch(`${serverEnv.backendApiUrl}/auth/refresh`, {
    method: 'GET',
    headers: {
      ...clientAddressHeaders(request.headers),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    cache: 'no-store',
  });
};

// 화면 이동 중 로그인 쿠키가 만료된 경우. 어떤 결과든 원래 주소로 돌려보낸다.
// 갱신이 됐거나 거절됐으면 표시 쿠키를 지운다. 서버가 잠깐 안 되면 표시는 남겨 다음에 다시 시도하되,
// 잠시 쉬는 표시를 함께 심는다. 둘 중 하나는 늘 있으므로 반복 이동이 생기지 않는다.
const refreshAndReturn = async (request: NextRequest, next: string) => {
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: safeNextPath(next), 'Cache-Control': 'no-store' },
  });
  let unavailable = true;
  try {
    const refreshResponse = await requestBackendRefresh(request);
    unavailable = refreshResponse.status >= 500;
    if (refreshResponse.ok) applySetCookies(refreshResponse, response);
  } catch {
    // 서버에 닿지 않으면 로그인 화면 흐름으로 돌아간다.
  }
  response.headers.append(
    'Set-Cookie',
    unavailable ? refreshWaitCookie() : sessionHintCookie('expire')
  );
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
