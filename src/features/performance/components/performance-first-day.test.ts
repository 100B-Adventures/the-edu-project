import { describe, expect, it } from 'vitest';

import { isFirstDay } from './performance-page';

const zero = { pagesWritten: 0, revisions: 0, reviews: 0, exp: 0 };
const some = { pagesWritten: 84, revisions: 31, reviews: 22, exp: 507 };

describe('내 성과 첫날 안내 문구 조건(P-FIRST)', () => {
  it('P-FIRST-1 이번 주도 지금까지도 0이면 첫날 안내를 보인다', () => {
    expect(isFirstDay(zero, zero)).toBe(true);
    expect(isFirstDay(zero)).toBe(true);
  });
  it('P-FIRST-2 이번 주가 0이어도 지금까지 기록이 있으면 첫날 안내를 숨긴다', () => {
    expect(isFirstDay(zero, some)).toBe(false);
  });
  it('P-FIRST-3 이번 주 기록이 있으면 숨긴다', () => {
    expect(isFirstDay(some, some)).toBe(false);
  });
});
