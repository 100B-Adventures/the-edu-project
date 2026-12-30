import type { Stroke } from '@/shared/components/drawing';

/**
 * 서버가 받았다고 확인한 필기의 표지. 서버는 그날의 획을 돌려주지 않아, 이 기기에 남은 획 초안이
 * 낸 것과 같은지는 낼 때 남긴 이 표지로만 안다. 표지가 없으면(다른 기기에서 냄) 다른 초안으로 본다.
 */
const storageKey = (persistKey: string) => `p58-sent:${persistKey}`;
const signature = (strokes: Stroke[]) => strokes.map(({ id }) => id).join(',');

export const markSentStrokes = (persistKey: string, strokes: Stroke[]) => {
  try {
    window.localStorage.setItem(storageKey(persistKey), signature(strokes));
  } catch {
    // 저장이 막힌 기기에서는 '필기 보기' 가 한 번 더 뜰 뿐이다.
  }
};

export const isSentStrokes = (persistKey: string, strokes: Stroke[]) => {
  try {
    return (
      window.localStorage.getItem(storageKey(persistKey)) === signature(strokes)
    );
  } catch {
    return false;
  }
};
