import { beforeEach, describe, expect, it } from 'vitest';

import { readSplit, snapSplit, writeSplit } from './solve-split';

describe('풀이 분할선(FDD §20.4.12 SV5)', () => {
  beforeEach(() => window.localStorage.clear());
  it('T-ELM-SV5 끄는 위치를 10% 단계로 맞추고 30~70 밖은 잘라낸다', () => {
    expect(snapSplit(44)).toBe(40);
    expect(snapSplit(56)).toBe(60);
    expect(snapSplit(5)).toBe(30);
    expect(snapSplit(99)).toBe(70);
  });
  it('T-ELM-SV5 새로 고침 뒤에도 비율이 남는다', () => {
    expect(readSplit()).toBeNull();
    writeSplit(60);
    expect(readSplit()).toBe(60);
  });
  it('T-ELM-SV5 거절: 모르는 저장값은 무시한다', () => {
    window.localStorage.setItem('odok.solve.split', '55');
    expect(readSplit()).toBeNull();
  });
});
