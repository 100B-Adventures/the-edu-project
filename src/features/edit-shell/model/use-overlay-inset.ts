import { useLayoutEffect, useState } from 'react';

import type { DockState } from './dock-reducer';
import { isRestored } from './restored-panels';

export type OverlayInset = {
  top: number;
  bottom: number;
  maxY: number;
  width: number;
};

/** 창을 아무리 눌려도 남기는 높이. 창 위끝은 아래 도구 막대에서 이만큼 위를 넘지 못한다. */
const MIN_HEIGHT = 160;
/** 평소 화면에서 끌어 내렸을 때 남기는 창 머리 높이(시안 solve.html:732, 화면 밖 막음). */
const HEAD_LEFT = 48;

/**
 * 떠 있는 창이 놓일 수 있는 위·아래 끝을 잰다. 전체 화면 머리줄·집중 위 띠처럼 창보다 위 층에 뜬 줄이 있으면
 * 그 아래(머리줄에서 늘어진 보기 이름표 포함)부터 아래 도구 막대 위까지다. 1023 이하(아래 시트)에서는 null.
 */
export const useOverlayInset = (full: boolean, focus: boolean) => {
  const [inset, setInset] = useState<OverlayInset | null>(null);
  useLayoutEffect(() => {
    // 값이 같으면 이전 값을 그대로 둬 창 크기가 흔들릴 때마다 셸 전체를 다시 그리지 않는다.
    const keep = (next: OverlayInset) =>
      setInset((prev) =>
        prev &&
        prev.top === next.top &&
        prev.bottom === next.bottom &&
        prev.maxY === next.maxY &&
        prev.width === next.width
          ? prev
          : next
      );
    const find = (testId: string) =>
      document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
    const overlaid = full || focus;
    const head = overlaid
      ? find(full ? 'edit-shell-header' : 'focus-strip')
      : null;
    const bar = overlaid ? find('edit-bottom-bar') : null;
    const apply = () => {
      if (window.innerWidth < 1024) return setInset(null);
      const { innerWidth: width, innerHeight: height } = window;
      const headBottom = head?.getBoundingClientRect().bottom ?? 0;
      if (!headBottom)
        return keep({
          top: 0,
          bottom: height,
          maxY: height - HEAD_LEFT,
          width,
        });
      const tipBottom =
        head
          ?.querySelector('[data-testid="view-mode-tip"]')
          ?.getBoundingClientRect().bottom ?? 0;
      const top = Math.ceil(Math.max(headBottom, tipBottom)) + 8;
      const barTop = bar?.getBoundingClientRect().top ?? 0;
      const bottom = barTop > top ? barTop : height;
      const maxY = Math.max(top, bottom - MIN_HEIGHT - 8);
      keep({ top, bottom, maxY, width });
    };
    apply();
    const observer = new ResizeObserver(apply);
    if (head) observer.observe(head);
    if (bar) observer.observe(bar);
    window.addEventListener('resize', apply);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [full, focus]);
  return inset;
};

/**
 * 보이는 자리만 그 끝 안으로 옮기고 높이를 줄인다. 저장한 자리는 바꾸지 않아, 전체 화면을 끄면 원래 자리로 돌아온다.
 * 가로는 저장에서 되살린 창만 당긴다. 넓은 화면에서 저장한 x 면 닫기·접기가 화면 밖에 가기 때문이다.
 * 처음 뜬 창·다시 연 창·저장 자리에서 되살린 창·떼어 낸 창·끌어 올린 창에 같이 걸린다.
 */
export const belowOverlay = (
  floating: DockState['floating'],
  inset: OverlayInset | null
): DockState['floating'] => {
  if (!inset) return floating;
  return Object.fromEntries(
    Object.entries(floating).map(([panelId, panel]) => {
      const y = Math.min(Math.max(panel.y, inset.top), inset.maxY);
      const room = Math.max(MIN_HEIGHT, inset.bottom - y - 8);
      const x = isRestored(panel)
        ? Math.max(0, Math.min(panel.x, inset.width - panel.width))
        : panel.x;
      return [
        panelId,
        { ...panel, x, y, height: Math.min(panel.height, room) },
      ];
    })
  );
};
