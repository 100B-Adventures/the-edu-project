import { describe, expect, it } from 'vitest';

import { perfSubtitle } from './perf-subtitle';

describe('내 성과 머리 문구(FDD §20.4.7 PF1)', () => {
  it('T-ELM-PF1 무료·1:1 문구가 다르고 58일은 컴포넌트가 따로 그린다', () => {
    expect(perfSubtitle('FREE')).toBe('혼자 하는 학생 · 내가 정한 목표');
    expect(perfSubtitle('ONE')).toBe('1:1 수업');
    expect(perfSubtitle('PAID')).toBeNull();
    expect(perfSubtitle(undefined)).toBeNull();
  });
});
