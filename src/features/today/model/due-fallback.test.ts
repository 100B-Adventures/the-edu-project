import { describe, expect, it } from 'vitest';

import { fallbackDueAt } from './due-fallback';

const at = (iso: string) => new Date(iso);

describe('마감 대체 시각(시안 today.html setRange)', () => {
  it('[FR-84 84b] 58일·1:1 학생은 오늘 23:59 가 마감이다', () => {
    const now = at('2026-11-18T10:00:00'); // 수요일
    const due = new Date(fallbackDueAt('PAID', now));
    expect([due.getDate(), due.getHours(), due.getMinutes()]).toEqual([18, 23, 59]);
  });

  it('[FR-84 84b] 혼자 하는 학생은 이번 주 일요일 23:59 가 마감이다', () => {
    const now = at('2026-11-18T10:00:00'); // 수요일
    const due = new Date(fallbackDueAt('FREE', now));
    expect([due.getMonth(), due.getDate(), due.getDay(), due.getHours()]).toEqual([10, 22, 0, 23]);
  });

  it('[FR-84 84b] 일요일 23:59 를 넘긴 시각이면 지난 마감을 만들지 않고 다음 주로 간다', () => {
    const now = at('2026-11-22T23:59:30'); // 일요일 밤 11:59:30
    const due = new Date(fallbackDueAt('FREE', now));
    expect(due.getTime()).toBeGreaterThan(now.getTime());
    expect(due.getDay()).toBe(0);
  });
});
