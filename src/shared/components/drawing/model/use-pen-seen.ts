import { useEffect, useSyncExternalStore } from 'react';

/**
 * 이 기기에 펜이 닿은 적이 있는가(AC-85o, FDD §7.1·7.2). 기기 설정이라 계정에 안 올리고 localStorage 에만 둔다.
 * 보관이 막힌 환경(사생활 모드)에서는 이 화면을 연 동안 메모리만 쓴다.
 * 감지: window 에 pointerdown capture 리스너 하나. pointerType==='pen' 이거나 touchType==='stylus'(구형 터치 스타일러스).
 */
export const PEN_SEEN_KEY = 'dedu-pen-seen';

let memory = false;
let loaded = false;
const listeners = new Set<() => void>();
type PenSeenListener = (firstTime: boolean) => void;
const firstContact = new Set<PenSeenListener>();

const readStored = (): boolean => {
  try {
    return window.localStorage.getItem(PEN_SEEN_KEY) === '1';
  } catch {
    return false;
  }
};

const ensureLoaded = () => {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  memory = memory || readStored();
};

const emit = () => listeners.forEach((fn) => fn());

/** 펜이 닿았다고 기록한다. 처음 닿은 것이면 true. */
export const markPenSeen = (): boolean => {
  ensureLoaded();
  if (memory) return false;
  memory = true;
  try {
    window.localStorage.setItem(PEN_SEEN_KEY, '1');
  } catch {
    /* 메모리만 */
  }
  emit();
  firstContact.forEach((fn) => fn(true));
  return true;
};

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

const getSnapshot = () => {
  ensureLoaded();
  return memory;
};

/** 시험·재시작용: 메모리와 보관값을 비운다. */
export const resetPenSeenForTest = () => {
  memory = false;
  loaded = false;
  try {
    window.localStorage.removeItem(PEN_SEEN_KEY);
  } catch {
    /* 무시 */
  }
  emit();
};

export const onFirstPenContact = (fn: PenSeenListener) => {
  firstContact.add(fn);
  return () => {
    firstContact.delete(fn);
  };
};

/** 펜 접촉 감지를 켜고 지금 값을 돌려준다. 서버 첫 그림은 false 로 시작하고 붙은 뒤 보관값을 읽는다. */
export function usePenSeen(): boolean {
  const seen = useSyncExternalStore(subscribe, getSnapshot, () => false);
  useEffect(() => {
    ensureLoaded();
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'pen') markPenSeen();
    };
    const onTouch = (event: TouchEvent) => {
      const touch = event.touches[0] ?? event.changedTouches[0];
      if (
        touch &&
        (touch as Touch & { touchType?: string }).touchType === 'stylus'
      )
        markPenSeen();
    };
    window.addEventListener('pointerdown', onDown, { capture: true });
    window.addEventListener('touchstart', onTouch, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerdown', onDown, { capture: true });
      window.removeEventListener('touchstart', onTouch, { capture: true });
    };
  }, []);
  return seen;
}
