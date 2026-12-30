'use server';

import { cookies, headers } from 'next/headers';

import { serverEnv } from '@/shared/constants/api';
import { clientAddressHeaders } from '@/shared/lib/bff/client-address';

export type SessionStatus =
  | {
      status: 'authenticated';
      role: string;
      name: string;
      /** 서버가 ADMIN_MEMBER_IDS 설정으로 관리자 권한을 더 준 회원인지(본래 role 은 그대로). */
      isAdmin: boolean;
    }
  | { status: 'stale' }
  | { status: 'guest' };

export async function fetchMemberRole(): Promise<SessionStatus> {
  const cookieJar = await cookies();
  const hasAuthCookie = !!(
    cookieJar.get('Authorization') ??
    cookieJar.get('refresh') ??
    cookieJar.get('sid')
  );

  if (!hasAuthCookie) return { status: 'guest' };

  const SESSION_COOKIES = new Set(['Authorization', 'refresh']);
  const cookieHeader = cookieJar
    .getAll()
    .filter((c) => SESSION_COOKIES.has(c.name))
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');

  const forwarded = clientAddressHeaders(await headers());

  try {
    const res = await fetch(`${serverEnv.backendApiUrl}/members/info`, {
      headers: { ...forwarded, Cookie: cookieHeader },
      cache: 'no-store',
    });

    if (res.status === 401 || res.status === 403) return { status: 'stale' };

    if (res.ok && res.status !== 204) {
      const data = (await res.json())?.data;

      if (data?.role)
        return {
          status: 'authenticated',
          role: data.role,
          name: data.name ?? '',
          isAdmin: data.isAdmin === true || data.role === 'ROLE_ADMIN',
        };
    }
  } catch {
    // 네트워크 오류 등 → guest 처리
  }

  return { status: 'guest' };
}
