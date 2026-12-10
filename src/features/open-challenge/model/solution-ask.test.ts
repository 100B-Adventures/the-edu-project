import { describe, expect, it } from 'vitest';

import { solutionAskCopy } from './solution-ask';

describe('해설 보기 확인창(FDD §20.4.6 SV7)', () => {
  it('T-ELM-SV7 유료는 포인트 문구 세 줄, EXP 라는 말이 없다', () => {
    const copy = solutionAskCopy(false, 30);
    expect(copy.title).toBe('30 포인트 쓰고 해설 볼까요?');
    expect(copy.lines).toHaveLength(3);
    expect(copy.lines[2]).toBe('백지노트에서 또 보면 30 포인트를 또 써요');
    expect(copy.confirm).toBe('30 포인트 쓰고 보기');
    expect(JSON.stringify(copy)).not.toContain('EXP');
  });
  it('T-ELM-SV7 첫 1회 무료는 차감 없다고 말한다', () => {
    const copy = solutionAskCopy(true, 30);
    expect(copy.title).toBe('무료로 해설 볼까요?');
    expect(copy.lines[2]).toContain('차감 없음');
  });
});
