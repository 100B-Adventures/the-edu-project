import { describe, expect, it } from 'vitest';

import { isSoloInviteRoute } from './public-frame';

describe('초대장은 사이드 메뉴와 아래 탭 없이 연다', () => {
  it.each(['/invite', '/invite/error', '/invite/abc', '/invite-return'])(
    'INV-SOLO %s',
    (path) => {
      expect(isSoloInviteRoute(path)).toBe(true);
    }
  );

  it.each([
    '/invite/success',
    '/invite/challenge/abc',
    '/invite/cohort/abc',
    '/invitee',
    null,
  ])('INV-SOLO 거절: %s 는 기존 틀이다', (path) => {
    expect(isSoloInviteRoute(path)).toBe(false);
  });
});
