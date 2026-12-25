import { describe, expect, it } from 'vitest';

import { isNewProblem, questCountText } from './quest-kind';

describe('퀘스트 새 문제 판정', () => {
  it('QK-1 줄이 생겼어도 1회독 전(fresh)이면 새 문제다', () => {
    const started = { wrongAnswerId: 7, fresh: true };
    expect(isNewProblem(started)).toBe(true);
    expect(questCountText([started, { wrongAnswerId: 8, fresh: false }])).toBe(
      '새 문제 1 · 다시 풀 문제 1 · '
    );
  });

  it('QK-2 서버가 fresh 를 안 주면 줄이 없는 것만 새 문제다', () => {
    expect(isNewProblem({ wrongAnswerId: null })).toBe(true);
    expect(isNewProblem({ wrongAnswerId: 7 })).toBe(false);
  });
});
