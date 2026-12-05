import { describe, expect, it } from 'vitest';

import { homePathForToken } from './authed-home';

// 서명은 검증하지 않고 payload 만 읽는 함수라 서명 없는 토큰으로 충분하다(jsdom 에서 jose 서명은 Uint8Array 영역 문제로 불가).
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const sign = async (claims: Record<string, unknown>, exp: number) =>
  `${b64({ alg: 'none' })}.${b64({ ...claims, exp })}.sig`;

describe('로그인 상태의 홈 경로 (D-18)', () => {
  const future = Math.floor(Date.now() / 1000) + 600;
  it('HOME-01 학생·선생님·학부모 토큰은 각자 대시보드로 보낸다', async () => {
    expect(homePathForToken(await sign({ auth: 'ROLE_STUDENT' }, future))).toBe('/dashboard/student');
    expect(homePathForToken(await sign({ auth: 'ROLE_TEACHER' }, future))).toBe('/dashboard/teacher');
    expect(homePathForToken(await sign({ auth: 'ROLE_PARENT' }, future))).toBe('/dashboard/parent');
  });
  it('HOME-02 토큰이 없거나 만료됐거나 깨졌으면 보내지 않는다(공개 화면 유지, 로그인 튕김 방지)', async () => {
    expect(homePathForToken(undefined)).toBeNull();
    expect(homePathForToken('깨진값')).toBeNull();
    expect(
      homePathForToken(await sign({ auth: 'ROLE_STUDENT' }, Math.floor(Date.now() / 1000) - 10))
    ).toBeNull();
  });
});
