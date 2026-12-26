import { useSyncExternalStore } from 'react';

/** AI 핀 말풍선이 열린 쪽. 머리의 'AI 핀' 칩과 종이 위 AI 핀이 같은 말풍선을 여닫는다. */
let openPage: number | null = null;
const listeners = new Set<() => void>();

const set = (next: number | null) => {
  openPage = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const toggleAiPin = (pageId: number) =>
  set(openPage === pageId ? null : pageId);

export const closeAiPin = () => set(null);

export const useAiPinOpen = (pageId: number) =>
  useSyncExternalStore(
    subscribe,
    () => openPage === pageId,
    () => false
  );
