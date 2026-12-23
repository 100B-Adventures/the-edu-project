import type { Dispatch, PointerEvent as ReactPointerEvent } from 'react';

import type { DockAction, DockState } from './dock-reducer';

/**
 * 떠 있는 창 끌기: 창 머리 끌기(MOVE)와 여덟 방향 모서리 크기 조절(RESIZE).
 * 시안 solve.html:732 .win .wt — 머리를 끌면 따라 움직이고 화면 밖으로는 나가지 않으며(가로 120·세로 48 은 남김), 1023 이하는 끌지 않는다.
 */
export const useFloatingDrag = (
  floatingPanels: DockState['floating'],
  dispatch: Dispatch<DockAction>
) => {
  const beginMove = (
    panelId: string,
    event: ReactPointerEvent<HTMLElement>
  ) => {
    const floating = floatingPanels[panelId];
    if (!floating || window.innerWidth < 1024) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const offsetX = event.clientX - floating.x;
    const offsetY = event.clientY - floating.y;
    const move = (pointer: PointerEvent) => {
      dispatch({
        type: 'MOVE',
        panelId,
        x: Math.max(
          0,
          Math.min(window.innerWidth - 120, pointer.clientX - offsetX)
        ),
        y: Math.max(
          0,
          Math.min(window.innerHeight - 48, pointer.clientY - offsetY)
        ),
      });
    };
    const stop = (pointer: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      // 머리를 오른쪽 끝 40px 안에 놓으면 오른쪽 칸에 붙는다(paper-shell 부품 1)
      if (pointer.clientX > window.innerWidth - 40)
        dispatch({ type: 'DOCK', panelId });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  const beginResize = (
    panelId: string,
    direction: string,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const floating = floatingPanels[panelId];
    if (!floating) return;
    const start = { x: event.clientX, y: event.clientY, panel: floating };
    const move = (pointer: PointerEvent) => {
      const dx = pointer.clientX - start.x;
      const dy = pointer.clientY - start.y;
      const west = direction.includes('w');
      const north = direction.includes('n');
      dispatch({
        type: 'RESIZE',
        panelId,
        width:
          start.panel.width + (west ? -dx : direction.includes('e') ? dx : 0),
        height:
          start.panel.height + (north ? -dy : direction.includes('s') ? dy : 0),
        x: west ? start.panel.x + dx : start.panel.x,
        y: north ? start.panel.y + dy : start.panel.y,
      });
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  /** 붙은 창 머리를 왼쪽으로 24px 넘게 끌면 떼어 그 자리에서 이어 끈다(시안 _notekit.js bindDrag onUndock). */
  const beginUndock = (
    panelId: string,
    event: ReactPointerEvent<HTMLElement>
  ) => {
    if (window.innerWidth < 1024) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const startX = event.clientX;
    let floated = false;
    const move = (pointer: PointerEvent) => {
      if (!floated && startX - pointer.clientX < 24) return;
      const x = Math.max(0, pointer.clientX - 100);
      const y = Math.max(0, pointer.clientY - 20);
      dispatch(
        floated
          ? { type: 'MOVE', panelId, x, y }
          : { type: 'FLOAT', panelId, x, y }
      );
      floated = true;
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  return { beginMove, beginResize, beginUndock };
};
