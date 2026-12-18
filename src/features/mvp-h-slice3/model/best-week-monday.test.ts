import { describe, expect, it } from 'vitest';

import { mondayOf } from './best-week';

describe('이번 주 월요일(UF-57.4)', () => {
  it('T-TBEST-W1 토요일 오전 7시(한국 시간 9시 전)에도 그 주 월요일 날짜가 나온다', () => {
    expect(mondayOf(new Date(2026, 11, 19, 7, 0))).toBe('2026-12-14');
  });

  it('T-TBEST-W2 일요일은 그 주의 마지막 날이라 6일 전 월요일이다', () => {
    expect(mondayOf(new Date(2026, 11, 20, 23, 30))).toBe('2026-12-14');
  });

  it('T-TBEST-W3 월요일 새벽 0시도 그날이 월요일이다', () => {
    expect(mondayOf(new Date(2026, 11, 14, 0, 5))).toBe('2026-12-14');
  });
});
