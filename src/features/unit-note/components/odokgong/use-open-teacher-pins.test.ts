import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useOpenTeacherPins } from './use-open-teacher-pins';

vi.mock('@/features/unit-note/lib/ai-pin-store', () => ({
  closeAiPin: vi.fn(),
  useAiPinOpen: () => false,
}));

const open = (initialPinId?: number) =>
  renderHook(
    (pinId: number | undefined) =>
      useOpenTeacherPins({
        pageId: 22,
        pins: undefined,
        initialPinId: pinId,
        openAll: false,
      }),
    { initialProps: initialPinId }
  );

describe('보는 중에 다른 핀 알림을 누른다', () => {
  it('T-NV-PIN-OPEN-1 새로 온 pinId 의 말풍선을 펼친다', () => {
    const { result, rerender } = open(1);
    expect(result.current.openIds).toEqual([1]);
    rerender(2);
    expect(result.current.openIds).toEqual([2]);
  });

  it('T-NV-PIN-OPEN-2 pinId 가 그대로면 사용자가 닫은 말풍선을 다시 열지 않는다', () => {
    const { result, rerender } = open(1);
    act(() => result.current.toggle(1));
    rerender(1);
    expect(result.current.openIds).toEqual([]);
  });
});
