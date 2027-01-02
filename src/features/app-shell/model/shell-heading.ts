import { useLayoutEffect, useSyncExternalStore } from 'react';

/** 상단 바 제목을 화면이 정할 때(시안 t-lesson: 수업 이름 + 선생님 이름). 떠나면 비운다. */
export type ShellHeading = {
  title?: string;
  sub?: string;
  /** 아직 받는 중인 줄. 그 자리에 뼈대를 둔다(머리 높이가 바뀌지 않는다). */
  subPending?: boolean;
} | null;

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

export const useShellHeading = ({
  title,
  sub,
  pending = false,
  subPending = false,
}: {
  title?: string;
  sub?: string;
  /** 이름을 아직 못 받았다. */
  pending?: boolean;
  subPending?: boolean;
}) => {
  useLayoutEffect(() => {
    if (!title && !pending) return;
    set({ title, sub, subPending });
    return () => set(null);
  }, [title, sub, pending, subPending]);
};
