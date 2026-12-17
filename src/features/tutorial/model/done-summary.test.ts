import { describe, expect, it } from 'vitest';

import { allSkipped, tutorialDoneSummary } from './done-summary';

const step = (n: number, state: string) => ({ step: n, state, exp: 0 });

describe('TUT-DONE 튜토리얼 끝 화면 집계 (PRD AC-61j)', () => {
  it('TUT-DONE-1 1·5단계를 마쳤으면 개념노트·풀이노트·1회독 각 1, 레벨 2', () => {
    const s = tutorialDoneSummary(
      [step(1, 'DONE'), step(2, 'DONE'), step(5, 'DONE')],
      45
    );
    expect(s).toEqual({
      notes: 1,
      solutionNotes: 1,
      reviews: 1,
      level: 2,
      exp: 45,
    });
  });

  it('TUT-DONE-2 건너뛴 단계는 0 으로 사실대로 센다', () => {
    const s = tutorialDoneSummary([step(1, 'DONE'), step(5, 'SKIPPED')], 10);
    expect(s.notes).toBe(1);
    expect(s.solutionNotes).toBe(0);
    expect(s.reviews).toBe(0);
  });

  it('TUT-DONE-3 개념노트를 안 남겼으면 레벨 칸을 그리지 않는다', () => {
    expect(tutorialDoneSummary([step(1, 'SKIPPED')], 0).level).toBeNull();
  });

  it('TUT-DONE-4 앞 여섯 단계를 모두 건너뛰면 allSkipped', () => {
    expect(allSkipped([1, 2, 3, 4, 5, 6].map((n) => step(n, 'SKIPPED')))).toBe(
      true
    );
    expect(allSkipped([step(1, 'DONE')])).toBe(false);
    expect(allSkipped([])).toBe(false);
  });
});
