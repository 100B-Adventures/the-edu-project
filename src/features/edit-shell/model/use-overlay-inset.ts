import { useLayoutEffect, useState } from 'react';

import type { DockState } from './dock-reducer';

export type OverlayInset = { top: number; bottom: number };

/**
 * 전체 화면 머리줄·집중 위 띠처럼 떠 있는 창보다 위 층에 떠 있는 줄의 아래끝과, 아래 도구 막대의 위끝을 잰다.
 * 평소 화면(창이 머리줄 위 층)과 1023 이하(아래 시트)에서는 null.
 */
export const useOverlayInset = (full: boolean, focus: boolean) => {
  const [inset, setInset] = useState<OverlayInset | null>(null);
  useLayoutEffect(() => {
    if (!full && !focus) return setInset(null);
    const find = (testId: string) =>
      document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
    const head = find(full ? 'edit-shell-header' : 'focus-strip');
    const bar = find('edit-bottom-bar');
    const apply = () => {
      const bottomOfHead = head?.getBoundingClientRect().bottom ?? 0;
      if (window.innerWidth < 1024 || !bottomOfHead) return setInset(null);
      const top = Math.ceil(bottomOfHead) + 8;
      const barTop = bar?.getBoundingClientRect().top ?? 0;
      setInset({ top, bottom: barTop > top ? barTop : window.innerHeight });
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
 * 보이는 자리만 떠 있는 줄 아래·도구 막대 위로 옮긴다. 저장한 자리는 바꾸지 않아, 전체 화면을 끄면 원래 자리로 돌아온다.
 * 처음 뜬 창·다시 연 창·저장 자리에서 되살린 창·떼어 낸 창·끌어 올린 창에 같이 걸린다.
 */
export const belowOverlay = (
  floating: DockState['floating'],
  inset: OverlayInset | null
): DockState['floating'] => {
  if (!inset) return floating;
  return Object.fromEntries(
    Object.entries(floating).map(([panelId, panel]) => {
      const y = Math.max(panel.y, inset.top);
      const room = Math.max(160, inset.bottom - y - 8);
      return [panelId, { ...panel, y, height: Math.min(panel.height, room) }];
    })
  );
};
