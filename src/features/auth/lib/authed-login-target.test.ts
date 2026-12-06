import { describe, expect, it } from 'vitest';

import { resolveAuthedLoginTarget } from './redirect';

describe('D-154 로그인한 사람이 /login 에 왔을 때 보낼 곳', () => {
  const home = '/dashboard/student';

  it('카카오 콜백 뒤 from 이 /login?from=… 이면 로그인 화면으로 되돌리지 않고 대시보드로 보낸다', () => {
    expect(
      resolveAuthedLoginTarget({
        home,
        candidates: [encodeURIComponent('/login?from=/dashboard/student')],
      })
    ).toBe(home);
  });

  it('가드가 붙인 from 이 안전한 앱 경로면 그곳으로 보낸다(이메일·카카오 공통)', () => {
    expect(
      resolveAuthedLoginTarget({
        home,
        candidates: ['/community/notes/3', undefined, undefined],
      })
    ).toBe('/community/notes/3');
  });

  it('외부 주소·프로토콜 상대 경로는 무시하고 대시보드로 보낸다', () => {
    expect(
      resolveAuthedLoginTarget({
        home,
        candidates: ['//evil.com', 'https://evil.com'],
      })
    ).toBe(home);
  });

  it('쿼리가 없으면 역할별 대시보드로 보낸다', () => {
    expect(
      resolveAuthedLoginTarget({ home: '/dashboard/teacher', candidates: [] })
    ).toBe('/dashboard/teacher');
  });
});
