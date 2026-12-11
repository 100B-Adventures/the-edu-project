import { useSyncExternalStore } from 'react';

/**
 * 편집 셸(노트 쓰기·상세, 풀이, 백지) 머리줄 안의 튜토리얼 자리.
 * 편집 셸이 자리(빈 span)를 등록하면 안내 서랍은 화면에 떠 있는 대신 그 자리에 작은 표시 하나만 그린다.
 * 서랍을 따로 띄우지 않아 필기 영역·도구·저장·제출 버튼과 겹칠 수가 없다.
 */
let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

export const registerEditSlot = (element: HTMLElement | null) => {
  slot = element;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useEditSlot = (): HTMLElement | null =>
  useSyncExternalStore(
    subscribe,
    () => slot,
    () => null
  );
