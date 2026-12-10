import { describe, expect, it } from 'vitest';

import { unitHeading } from './unit-notes-below';

describe('내 노트 단원 제목 (QA N-5)', () => {
  it('T-UH-1 대단원 이름이 이미 과목이면 과목을 두 번 쓰지 않는다', () => {
    expect(unitHeading('공통수학1', '공통수학1')).toBe('공통수학1');
  });
  it('T-UH-2 과목과 대단원이 다르면 "과목 대단원" 으로 붙인다', () => {
    expect(unitHeading('미적분Ⅰ', '함수의 극한')).toBe('미적분Ⅰ 함수의 극한');
  });
  it('T-UH-3 과목이 없으면 대단원만 쓴다', () => {
    expect(unitHeading(null, '함수의 극한')).toBe('함수의 극한');
  });
});
