import { describe, expect, it } from 'vitest';

import { retroLinkLabel } from './retro-letters';

describe('회고 링크 편지 칩(FDD §20.4.5 TD16)', () => {
  it('T-ELM-TD16 편지 수를 보이고 0 이면 숨긴다', () => {
    expect(retroLinkLabel(2)).toBe('지난 회고 몰아 보기 · 선생님 편지 2');
    expect(retroLinkLabel(0)).toBe('지난 회고 몰아 보기');
  });
});
