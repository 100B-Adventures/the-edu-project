import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  FINGER_WRITE_KEY,
  effectiveFingerWrite,
  resetFingerWriteForTest,
  useFingerWrite,
} from './use-finger-write';
import { PEN_SEEN_KEY, resetPenSeenForTest } from './use-pen-seen';

const { showBottomToast, trackNoteEvent } = vi.hoisted(() => ({
  showBottomToast: vi.fn(),
  trackNoteEvent: vi.fn(),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({ showBottomToast }));
vi.mock('@/shared/lib/analytics/note-events', () => ({ trackNoteEvent }));

const penDown = () =>
  window.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true }), {
      pointerType: 'pen',
    })
  );

describe('TC-320-10 / TC-320-U5 손가락으로 쓰기 유효값', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetPenSeenForTest();
    resetFingerWriteForTest();
    showBottomToast.mockClear();
    trackNoteEvent.mockClear();
  });

  it('[정상] 유효값 표: 직접 바꾼 값이 있으면 그것, 없으면 펜이 한 번도 안 닿았을 때만 켜짐', () => {
    expect(effectiveFingerWrite(null, false)).toBe(true);
    expect(effectiveFingerWrite(null, true)).toBe(false);
    expect(effectiveFingerWrite('on', true)).toBe(true);
    expect(effectiveFingerWrite('off', false)).toBe(false);
  });

  it('[정상] 펜이 한 번도 안 닿은 기기는 켜진 채 시작하고, 펜이 처음 닿으면 자동으로 꺼지며 토스트·이벤트가 한 번씩 나온다', () => {
    const { result } = renderHook(() => useFingerWrite());
    expect(result.current.fingerWrite).toBe(true);
    act(() => penDown());
    expect(result.current.fingerWrite).toBe(false);
    expect(window.localStorage.getItem(PEN_SEEN_KEY)).toBe('1');
    expect(showBottomToast).toHaveBeenCalledTimes(1);
    expect(showBottomToast).toHaveBeenCalledWith(
      '펜이 닿았어요. 이제 손가락으로는 화면을 넘겨요',
      { aboveTools: true }
    );
    expect(trackNoteEvent).toHaveBeenCalledWith({
      name: 'note_finger_mode',
      on: false,
      reason: 'auto_pen',
    });
    act(() => penDown());
    expect(showBottomToast).toHaveBeenCalledTimes(1);
  });

  it('[경계] 직접 켠 기기는 펜이 닿아도 켜진 채 두고 토스트를 내지 않는다, 값은 이 기기에 남는다', () => {
    const { result } = renderHook(() => useFingerWrite());
    act(() => result.current.setFingerWrite(true));
    expect(window.localStorage.getItem(FINGER_WRITE_KEY)).toBe('on');
    act(() => penDown());
    expect(result.current.fingerWrite).toBe(true);
    expect(showBottomToast).not.toHaveBeenCalled();
    expect(trackNoteEvent).toHaveBeenCalledWith({
      name: 'note_finger_mode',
      on: true,
      reason: 'user',
    });
  });

  it('[정상] 이미 펜이 닿았던 기기에서 다시 열면 꺼진 채 시작하고 토스트가 다시 나오지 않는다', () => {
    window.localStorage.setItem(PEN_SEEN_KEY, '1');
    resetPenSeenForTest();
    window.localStorage.setItem(PEN_SEEN_KEY, '1');
    const { result } = renderHook(() => useFingerWrite());
    expect(result.current.fingerWrite).toBe(false);
    act(() => penDown());
    expect(showBottomToast).not.toHaveBeenCalled();
  });
});
