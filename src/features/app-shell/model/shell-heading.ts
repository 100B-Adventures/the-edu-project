import { useEffect, useSyncExternalStore } from 'react';

/** 상단 바 제목을 화면이 정할 때(시안 t-lesson: 수업 이름 + 선생님 이름). 떠나면 비운다. */
export type ShellHeading = { title: string; sub?: string } | null;

let current: ShellHeading = null;
const listeners = new Set<() => void>();

const set = (next: ShellHeading) => {
  current = next;
  listeners.forEach((listener) => listener());
};

export const useShellHeadingValue = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null
  );

export const useShellHeading = (title?: string, sub?: string) => {
  useEffect(() => {
    if (!title) return;
    set({ title, sub });
    return () => set(null);
  }, [title, sub]);
};
