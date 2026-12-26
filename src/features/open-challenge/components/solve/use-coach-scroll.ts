import { type RefObject, useEffect } from 'react';

const TOP_GAP = 8;

/**
 * 새 말이 오면 대화를 내린다. 마지막 말이 답 칸보다 길면 맨 아래가 아니라 그 말의 머리에 맞춰 처음부터 읽게 한다.
 * 답(마크다운·수식)은 뒤늦게 그려져 자라므로, 마지막 말의 크기가 바뀔 때마다 다시 맞춘다.
 */
export const useCoachScroll = (
  areaRef: RefObject<HTMLDivElement | null>,
  messages: unknown,
  isAiReplying: boolean
) => {
  useEffect(() => {
    const area = areaRef.current;
    const last = area?.lastElementChild;
    if (!area || !last) return;
    const place = () => {
      const lastTop =
        last.getBoundingClientRect().top -
        area.getBoundingClientRect().top +
        area.scrollTop;
      area.scrollTop = Math.min(
        area.scrollHeight - area.clientHeight,
        lastTop - TOP_GAP
      );
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(last);
    // 창을 붙이거나 떼면 내용이 옮겨지며 스크롤이 처음으로 돌아간다. 칸 크기가 바뀔 때도 다시 맞춘다.
    observer.observe(area);
    return () => observer.disconnect();
  }, [areaRef, messages, isAiReplying]);
};
