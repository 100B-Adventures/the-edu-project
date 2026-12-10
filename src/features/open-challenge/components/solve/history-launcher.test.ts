import { describe, expect, it } from 'vitest';

import { historyTotal } from './history-launcher';

describe('예전 풀이 런처(FDD §20.4.14 SN3·§20.4.15 BK1, 3.1.9 solve.html:567)', () => {
  it('T-ELM-SN3 시도와 공유한 풀이를 합쳐 센다', () => {
    expect(historyTotal({ attempts: [1, 2], reviews: [3] })).toBe(3);
  });
  it('T-ELM-BK1 거절: 기록이 없으면 0 이라 런처를 만들지 않는다', () => {
    expect(historyTotal(null)).toBe(0);
    expect(historyTotal({ attempts: [], reviews: [] })).toBe(0);
  });
});
