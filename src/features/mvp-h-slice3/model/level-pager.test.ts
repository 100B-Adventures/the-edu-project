import { describe, expect, it } from 'vitest';

import { levelPagerLabel, levelPagerNext, levelPagerPrev } from './level-pager';

describe('레벨 문제 pager(FDD §20.4.2 LV5)', () => {
  it('T-ELM-LV5 n/3 표시와 form → probs → photo 순서', () => {
    expect(levelPagerLabel(0, 3)).toBe('1/3');
    expect(levelPagerPrev(0)).toEqual({ kind: 'form' });
    expect(levelPagerNext(0, 3)).toEqual({ kind: 'problem', index: 1 });
    expect(levelPagerNext(2, 3)).toEqual({ kind: 'photo' });
  });
  it('T-ELM-LV5 거절: 두 번째 문제의 이전은 form 이 아니라 첫 문제', () => {
    expect(levelPagerPrev(1)).toEqual({ kind: 'problem', index: 0 });
  });
});

describe('비회원 결과 저장 이동(FDD §20.4.2 LV8)', () => {
  it('T-ELM-LV8 두 버튼 모두 testId 를 복귀 주소에 싣는다', async () => {
    const { levelSaveHref } = await import('./level-pager');
    expect(levelSaveHref('/register', 7)).toBe(
      '/register?redirect=%2Flevel%3FtestId%3D7'
    );
    expect(levelSaveHref('/login', 7)).toContain('testId%3D7');
  });
});
