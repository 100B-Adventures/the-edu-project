import { cookies } from 'next/headers';

import { decodeJwt } from 'jose';

const HOME_BY_ROLE: Record<string, string> = {
  ROLE_STUDENT: '/dashboard/student',
  ROLE_TEACHER: '/dashboard/teacher',
  ROLE_PARENT: '/dashboard/parent',
  ROLE_ADMIN: '/admin',
};

/** 토큰의 역할로 로그인한 사람의 홈 경로를 정한다. 만료됐거나 읽을 수 없으면 null(공개 화면을 그대로 보인다). */
export const homePathForToken = (
  token: string | undefined,
  now = Date.now()
): string | null => {
  if (!token) return null;
  try {
    const claims = decodeJwt(token);
    if (typeof claims.exp === 'number' && claims.exp * 1000 <= now) return null;
    const role = typeof claims.auth === 'string' ? claims.auth : '';
    return HOME_BY_ROLE[role] ?? null;
  } catch {
    return null;
  }
};

/** 서버 컴포넌트에서 쓴다. 로그인 상태면 그 사람의 대시보드 경로, 아니면 null. */
export const getAuthedHomePath = async (): Promise<string | null> => {
  const store = await cookies();
  return homePathForToken(store.get('Authorization')?.value);
};
