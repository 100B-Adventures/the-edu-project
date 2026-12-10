import { describe, expect, it } from 'vitest';

import { paneHidden } from './solve-zoom';

describe('풀이 칸 전체 보기(FDD §20.4.12 SV6)', () => {
  it('T-ELM-SV6 칸을 누르면 다른 칸이 접히고 해제하면 둘 다 보인다', () => {
    expect(paneHidden('problem', 'solution')).toBe(true);
    expect(paneHidden('problem', 'problem')).toBe(false);
    expect(paneHidden(null, 'solution')).toBe(false);
  });
});
