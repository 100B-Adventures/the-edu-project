import { describe, expect, it } from 'vitest';

import { STEP3_TIPS, TUTORIAL_STEPS } from '../model/steps';

describe('TUT-TIP 3단계 네 차례 안내 (시안 _tut.js T3a~T3d)', () => {
  it('TUT-TIP-1 3단계 안내는 네 차례이고 마지막이 제출 안내다', () => {
    expect(STEP3_TIPS).toHaveLength(4);
    expect(STEP3_TIPS[3]).toContain('제출');
  });

  it('TUT-TIP-2 일곱 단계는 그대로이고 3단계는 행동 단계다', () => {
    expect(TUTORIAL_STEPS).toHaveLength(7);
    expect(TUTORIAL_STEPS[2]).toMatchObject({ step: 3, kind: 'action' });
  });
});
