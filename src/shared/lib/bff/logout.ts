import { NextResponse } from 'next/server';

import { sessionHintCookie } from './session';
import { collectSetCookies } from './utils.cookies';

// 갱신 쿠키가 심겼을 수 있는 경로. 옛 경로는 2026-12 이전 카카오 로그인이 남긴 것이다.
const REFRESH_PATHS = ['/api/v1/auth/refresh', '/api/auth/refresh'];

/**
 * 로그아웃 때 붙이는 만료 헤더. 브라우저는 이름·Domain·Path 가 모두 같아야 지우므로 조합을 전부 만든다.
 * Domain 값은 화면 서버가 모르므로 백엔드 logout 응답에서 읽는다.
 */
export const appendExpiredSessionCookies = (
  backendResponse: Response | null,
  target: NextResponse
) => {
  const domains = new Set<string>(['']);
  (backendResponse ? collectSetCookies(backendResponse) : []).forEach(
    (cookie) => {
      const domain = /;\s*Domain=([^;]+)/i.exec(cookie)?.[1];
      if (domain) domains.add(domain);
    }
  );
  const secure = process.env.NODE_ENV === 'production' ? ['Secure'] : [];
  const targets = [
    { name: 'Authorization', path: '/' },
    ...REFRESH_PATHS.map((path) => ({ name: 'refresh-token', path })),
  ];

  domains.forEach((domain) =>
    targets.forEach(({ name, path }) =>
      target.headers.append(
        'Set-Cookie',
        [
          `${name}=`,
          `Path=${path}`,
          'HttpOnly',
          'SameSite=Lax',
          'Max-Age=0',
          ...(domain ? [`Domain=${domain}`] : []),
          ...secure,
        ].join('; ')
      )
    )
  );
  target.headers.append('Set-Cookie', sessionHintCookie('expire'));
};
