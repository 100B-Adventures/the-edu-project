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
    let placed = 0;
    // 사용자가 직접 옮겨 읽는 자리(위·아래). 새 말이 오기 전까지는 칸 크기가 바뀌어도 그대로 둔다.
    let reading: number | null = null;
    const place = () => {
      if (reading !== null) {
        // 창을 붙이거나 떼면 내용이 옮겨지며 스크롤이 처음으로 돌아간다. 읽던 자리로 되돌린다.
        if (area.scrollTop === 0) area.scrollTop = reading;
        return;
      }
      const lastTop =
        last.getBoundingClientRect().top -
        area.getBoundingClientRect().top +
        area.scrollTop;
      placed = Math.max(
        0,
        Math.min(area.scrollHeight - area.clientHeight, lastTop - TOP_GAP)
      );
      area.scrollTop = placed;
    };
    const remember = () => {
      reading =
        Math.abs(area.scrollTop - placed) > TOP_GAP ? area.scrollTop : null;
    };
    place();
    area.addEventListener('scroll', remember, { passive: true });
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(last);
    observer?.observe(area);
    return () => {
      area.removeEventListener('scroll', remember);
      observer?.disconnect();
    };
  }, [areaRef, messages, isAiReplying]);
};
