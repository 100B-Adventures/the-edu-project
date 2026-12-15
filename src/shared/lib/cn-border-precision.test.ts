import { describe, expect, it } from 'vitest';

import { cn } from './utils';

describe('cn 테두리 두께 토큰 (R25 알약 테두리 0px)', () => {
  it('T-CN-1 border-precision 은 뒤따르는 테두리 색 클래스에 지워지지 않는다', () => {
    const merged = cn(
      'border-precision',
      'border-line-line2',
      'data-[state=checked]:border-gray-12'
    );
    expect(merged).toContain('border-precision');
    expect(merged).toContain('border-line-line2');
  });

  it('T-CN-2 거절: 같은 두께 그룹끼리는 뒤의 것이 이긴다', () => {
    expect(cn('border', 'border-precision')).toBe('border-precision');
  });
});
