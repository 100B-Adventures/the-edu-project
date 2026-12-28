// 로그인 상태를 잇는 데 화면 서버(미들웨어·라우트)와 브라우저가 함께 쓰는 값.

/** 로그인한 적이 있다는 표시(비밀값 없음). 갱신 쿠키는 갱신 경로에만 실려 다른 주소에서는 안 보인다. */
export const SESSION_HINT_COOKIE = 'odk_session';
const SESSION_HINT_MAX_AGE = 60 * 60 * 24 * 7;

/** 갱신 서버가 잠깐 안 될 때 화면 이동이 갱신 경로를 되풀이하지 않게 잠시 쉬는 표시. */
export const REFRESH_WAIT_COOKIE = 'odk_refresh_wait';
const REFRESH_WAIT_SECONDS = 30;

export const refreshWaitCookie = () =>
  [
    `${REFRESH_WAIT_COOKIE}=1`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${REFRESH_WAIT_SECONDS}`,
  ].join('; ');

/** 미들웨어가 로그인 쿠키 없는 API 요청에 돌려주는 코드. */
export const SESSION_COOKIE_MISSING = 'SESSION_COOKIE_MISSING';

export const sessionHintCookie = (value: 'set' | 'expire') =>
  [
    `${SESSION_HINT_COOKIE}=${value === 'set' ? '1' : ''}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${value === 'set' ? SESSION_HINT_MAX_AGE : 0}`,
    ...(process.env.NODE_ENV === 'production' &&
    process.env.BFF_STRIP_SECURE_FOR_LOCAL !== '1'
      ? ['Secure']
      : []),
  ].join('; ');

/** 갱신 뒤 돌아갈 주소. 같은 화면 서버의 화면 주소만 받고 나머지는 첫 화면으로 보낸다. */
export const safeNextPath = (raw: string) => {
  try {
    const url = new URL(raw, 'http://local');
    const path = `${url.pathname}${url.search}`;
    if (url.origin !== 'http://local') return '/';
    if (path.startsWith('//') || path.startsWith('/api/')) return '/';
    return path;
  } catch {
    return '/';
  }
};
