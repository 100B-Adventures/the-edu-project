import { describe, expect, it } from 'vitest';

import { roomPeriodProgress } from './office-summary-model';

describe('교무실 머리 진행률 막대 (7회차 QA)', () => {
  it('T-PROG-1 기간 한가운데면 50% 로 읽는다', () => {
    expect(
      roomPeriodProgress(
        { periodStart: '2026-12-01', periodEnd: '2026-12-11' },
        new Date('2026-12-06T00:00:00Z')
      )?.percent
    ).toBe(50);
  });

  it('T-PROG-2 기간이 없거나 거꾸로면 막대를 만들지 않는다', () => {
    expect(
      roomPeriodProgress({ periodStart: null, periodEnd: null })
    ).toBeUndefined();
    expect(
      roomPeriodProgress({ periodStart: '2026-12-11', periodEnd: '2026-12-01' })
    ).toBeUndefined();
  });
});
