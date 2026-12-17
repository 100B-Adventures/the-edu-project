import { describe, expect, it } from 'vitest';

import { reviewChip } from './teacher-lesson-parts';

describe('같이 푼 문제 칩 (시안 t-lesson "N회독 k/5")', () => {
  it('T-G5-ROUND-FE-1 서버가 회독 수를 주면 "N회독 k/5", 안 주면 "N회독에 담김"', () => {
    expect(reviewChip({ reviewRound: 2, maxReviews: 5 })).toBe('N회독 2/5');
    expect(reviewChip({ reviewRound: 0, maxReviews: 5 })).toBe('N회독 0/5');
    expect(reviewChip({ reviewRound: null, maxReviews: 5 })).toBe(
      'N회독에 담김'
    );
    expect(reviewChip({})).toBe('N회독에 담김');
  });

  it('T-G5-ROUND-FE-2 최대 회독 수를 안 주면 5 로 읽는다', () => {
    expect(reviewChip({ reviewRound: 3 })).toBe('N회독 3/5');
  });
});
