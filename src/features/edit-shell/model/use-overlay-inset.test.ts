import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useOverlayInset } from './use-overlay-inset';

describe('창이 놓일 수 있는 위·아래 끝', () => {
  it('창 크기 알림이 와도 값이 같으면 같은 객체를 둔다', () => {
    const { result } = renderHook(() => useOverlayInset(false, false));
    const first = result.current;
    expect(first).not.toBeNull();
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toBe(first);
  });
});
