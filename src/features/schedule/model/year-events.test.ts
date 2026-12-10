import { describe, expect, it } from 'vitest';

import { daysUntil, ddayLabel, nearestDeadlines } from './year-events';

const ev = (id: number, startsOn: string, kind = 'EXAM') => ({
  id,
  title: `일정${id}`,
  startsOn,
  kind,
});

describe('연간 일정 마감 3줄(FDD TD11·PL1)', () => {
  it('T-ELM-PL1 D-day 를 계산한다', () => {
    expect(daysUntil('2026-12-20', '2026-12-10')).toBe(10);
    expect(ddayLabel(10)).toBe('D-10');
    expect(ddayLabel(0)).toBe('D-day');
    expect(ddayLabel(-2)).toBe('D+2');
  });
  it('T-ELM-TD11 마감은 가까운 순 3줄, 지난 것과 목표는 뺀다', () => {
    const list = nearestDeadlines(
      [
        ev(1, '2026-12-30'),
        ev(2, '2026-12-12'),
        ev(3, '2026-11-01'),
        ev(4, '2026-12-11', 'GOAL'),
        ev(5, '2026-12-20'),
        ev(6, '2027-01-05'),
      ],
      '2026-12-10'
    );
    expect(list.map((item) => item.id)).toEqual([2, 5, 1]);
    expect(list[0]?.dday).toBe('D-2');
  });
});
