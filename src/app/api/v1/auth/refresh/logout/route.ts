import { NextRequest, NextResponse } from 'next/server';

import { serverEnv } from '@/shared/constants/api';
import { applySetCookies, extractErrorMessage, safeJson } from '@/shared/lib';
import { clientAddressHeaders } from '@/shared/lib/bff/client-address';
import { appendExpiredSessionCookies } from '@/shared/lib/bff/logout';

if (!serverEnv.backendApiUrl) throw new Error('BASE_URL is not defined');

export async function POST(request: NextRequest) {
  const cookieHeader = request.headers.get('cookie');
  const logoutResponse = await fetch(`${serverEnv.backendApiUrl}/auth/logout`, {
    method: 'POST',
    headers: {
      ...clientAddressHeaders(request.headers),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    },
    cache: 'no-store',
  });

  const payload = await safeJson(logoutResponse);

  const response =
    logoutResponse.status === 204
      ? new NextResponse(null, { status: logoutResponse.status })
      : NextResponse.json(payload ?? null, {
          status: logoutResponse.status,
          headers: {
            'Content-Type':
              logoutResponse.headers.get('Content-Type') ?? 'application/json',
          },
        });

  applySetCookies(logoutResponse, response);
  appendExpiredSessionCookies(logoutResponse, response);

  if (!logoutResponse.ok && logoutResponse.status !== 204) {
    const message = extractErrorMessage(payload) ?? '로그아웃에 실패했습니다.';
    const errorResponse = NextResponse.json(
      { message },
      { status: logoutResponse.status }
    );
    applySetCookies(logoutResponse, errorResponse);
    appendExpiredSessionCookies(logoutResponse, errorResponse);
    return errorResponse;
  }

  return response;
}
