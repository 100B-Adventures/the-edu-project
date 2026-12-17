import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { trackNoteEvent } from '@/shared/lib/analytics/note-events';

import { onFirstPenContact, usePenSeen } from './use-pen-seen';

/**
 * 손가락으로 쓰기(AC-85o, FDD §7). 유효값 = 학생이 직접 바꾼 값이 있으면 그것, 없으면 "펜이 한 번도 안 닿았으면 켜짐".
 * 직접 바꾼 값은 이 기기에만 남는다(계정에 따라다니지 않음).
 */
export const FINGER_WRITE_KEY = 'dedu-finger-write';
export type FingerWriteUser = 'on' | 'off' | null;

let userValue: FingerWriteUser = null;
let loaded = false;
const listeners = new Set<() => void>();

const readStored = (): FingerWriteUser => {
  try {
    const raw = window.localStorage.getItem(FINGER_WRITE_KEY);
    return raw === 'on' || raw === 'off' ? raw : null;
  } catch {
    return null;
  }
};

const ensureLoaded = () => {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  userValue = userValue ?? readStored();
};

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const getSnapshot = (): FingerWriteUser => {
  ensureLoaded();
  return userValue;
};

const setUserValue = (next: FingerWriteUser) => {
  ensureLoaded();
  userValue = next;
  try {
    if (next) window.localStorage.setItem(FINGER_WRITE_KEY, next);
    else window.localStorage.removeItem(FINGER_WRITE_KEY);
  } catch {
    /* 메모리만 */
  }
  listeners.forEach((fn) => fn());
};

export const resetFingerWriteForTest = () => {
  userValue = null;
  loaded = false;
  try {
    window.localStorage.removeItem(FINGER_WRITE_KEY);
  } catch {
    /* 무시 */
  }
  listeners.forEach((fn) => fn());
};

/** 유효값 표(FDD §7.1): 직접 바꾼 값이 있으면 그것, 없으면 !penSeen. */
export const effectiveFingerWrite = (
  user: FingerWriteUser,
  penSeen: boolean
): boolean => (user === null ? !penSeen : user === 'on');

let wired = false;

/**
 * 펜이 처음 닿는 순간(직접 바꾼 값이 없을 때만) 토스트 한 번 + 이벤트 한 번. 이미 직접 켠 기기는 켜진 채 둔다.
 * 앱 어디서든 한 번만 이어진다.
 */
const wireAutoOff = () => {
  if (wired) return;
  wired = true;
  onFirstPenContact(() => {
    if (getSnapshot() !== null) return;
    showBottomToast('펜이 닿았어요. 이제 손가락으로는 화면을 넘겨요', {
      aboveTools: true,
    });
    trackNoteEvent({ name: 'note_finger_mode', on: false, reason: 'auto_pen' });
  });
};

export function useFingerWrite(): {
  fingerWrite: boolean;
  penSeen: boolean;
  user: FingerWriteUser;
  setFingerWrite: (on: boolean) => void;
} {
  const penSeen = usePenSeen();
  const user = useSyncExternalStore(subscribe, getSnapshot, () => null);
  useEffect(() => {
    wireAutoOff();
  }, []);
  const setFingerWrite = useCallback((on: boolean) => {
    setUserValue(on ? 'on' : 'off');
    trackNoteEvent({ name: 'note_finger_mode', on, reason: 'user' });
  }, []);
  return {
    fingerWrite: effectiveFingerWrite(user, penSeen),
    penSeen,
    user,
    setFingerWrite,
  };
}
