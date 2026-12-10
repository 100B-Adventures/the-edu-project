import { describe, expect, it } from 'vitest';

import { solveSourceChip } from './solve-source';

describe('풀이 화면 출처 칩(FDD §20.4.12 SV2)', () => {
  it('T-ELM-SV2 58일에서 오면 "58일 N일차", 숙제에서 오면 "숙제"', () => {
    expect(solveSourceChip('?from=program&day=22')).toBe('58일 22일차');
    expect(solveSourceChip('?from=homework')).toBe('숙제');
    expect(solveSourceChip('?from=unit:16')).toBe('단원 복습');
  });
  it('T-ELM-SV2 거절: 출처가 없거나 모르는 값이면 칩이 없다', () => {
    expect(solveSourceChip('')).toBeNull();
    expect(solveSourceChip('?from=other')).toBeNull();
  });
});
