import { useSyncExternalStore } from 'react';

/** 상단 바 오른쪽(시안 .topbar right) 자리. 상단 바가 올리고, 화면이 그 자리에 단추를 그린다. */
let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

export const setShellActionSlot = (next: HTMLElement | null) => {
  if (next === slot) return;
  slot = next;
  listeners.forEach((listener) => listener());
};

export const useShellActionSlot = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => slot,
    () => null
  );
