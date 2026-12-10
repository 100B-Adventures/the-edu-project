import { describe, expect, it } from 'vitest';

import { programBand } from './program-band';

describe('연간 일정 58일 띠(FDD TD10)', () => {
  it('T-ELM-TD10 22일차면 시작은 21일 전, 끝은 시작 + 57일', () => {
    expect(
      programBand({ currentDay: 22, totalDays: 58 }, '2026-12-10')
    ).toEqual({
      startsOn: '2026-11-19',
      endsOn: '2027-01-15',
      label: '58일 프로그램 · 22일차',
    });
  });
  it('T-ELM-TD10 거절: 프로그램이 없으면 띠가 없다', () => {
    expect(programBand(null, '2026-12-10')).toBeNull();
  });
});
