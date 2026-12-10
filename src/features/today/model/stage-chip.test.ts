import { describe, expect, it } from 'vitest';

import { stageChipLabel } from './stage-chip';

describe('오늘 머리 칩(FDD §20.4.5 TD1)', () => {
  it('T-ELM-TD1 서버 값이 우선이고 없으면 트랙별 문구가 다르다', () => {
    expect(stageChipLabel('3등급 정체 단계', 'PAID')).toBe('3등급 정체 단계');
    expect(stageChipLabel(null, 'FREE')).toBe('혼자 하는 학생');
    expect(stageChipLabel(undefined, 'ONE')).toBe('1:1 수업');
  });
  it('T-ELM-TD1 거절: 58일은 서버 값 없이는 칩을 만들지 않는다', () => {
    expect(stageChipLabel(null, 'PAID')).toBeNull();
    expect(stageChipLabel(null, undefined)).toBeNull();
  });
});
