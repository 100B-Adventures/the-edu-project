import { useEffect, useSyncExternalStore } from 'react';

/** 상단 바 제목 아래 작은 글씨(시안 .topbar .s). 화면이 올리고, 떠나면 비운다. */
let current = '';
const listeners = new Set<() => void>();

const set = (next: string) => {
  if (next === current) return;
  current = next;
  listeners.forEach((listener) => listener());
};

export const useShellSubValue = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => ''
  );

export const useShellSub = (text: string) => {
  useEffect(() => {
    set(text);
    return () => set('');
  }, [text]);
};
