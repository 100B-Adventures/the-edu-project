import type { Dispatch, PointerEvent as ReactPointerEvent } from 'react';

import {
  type DockAction,
  type DockState,
  MAX_RESIZE_HEIGHT,
  MAX_WIDTH,
  MIN_RESIZE_HEIGHT,
  MIN_WIDTH,
  clamp,
} from './dock-reducer';
import type { OverlayInset } from './use-overlay-inset';

/**
 * 누른 그 포인터(손가락·펜·마우스)만 따라간다. 손을 떼면 onUp, 브라우저가 가져가면(pointercancel) 그냥 끝낸다.
 * 끝낼 때 리스너를 모두 풀어야 다음 필기 획이 창을 끌고 가지 않는다.
 */
const trackPointer = (
  pointerId: number,
  onMove: (pointer: PointerEvent) => void,
  onUp?: (pointer: PointerEvent) => void
) => {
  const move = (pointer: PointerEvent) => {
    if (pointer.pointerId === pointerId) onMove(pointer);
  };
  const stop = (pointer: PointerEvent) => {
    if (pointer.pointerId !== pointerId) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    if (pointer.type === 'pointerup') onUp?.(pointer);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
};

/** 이만큼은 움직여야 그 축을 옮긴 것으로 본다(가로 끌기의 손떨림이 세로 자리를 바꾸지 않게). */
const moved = (delta: number) => Math.abs(delta) >= 4;

/**
 * 떠 있는 창 끌기: 창 머리 끌기(MOVE)와 여덟 방향 모서리 크기 조절(RESIZE).
 * 시안 solve.html:732 .win .wt — 머리를 끌면 따라 움직이고 화면 밖으로는 나가지 않으며(가로 120·세로 48 은 남김), 1023 이하는 끌지 않는다.
 */
export const useFloatingDrag = (
  savedPanels: DockState['floating'],
  dispatch: Dispatch<DockAction>,
  floatingPanels: DockState['floating'] = savedPanels,
  inset: OverlayInset | null = null
) => {
  const beginMove = (
    panelId: string,
    event: ReactPointerEvent<HTMLElement>
  ) => {
    const floating = floatingPanels[panelId];
    if (!floating || window.innerWidth < 1024) return;
    if ((event.target as HTMLElement).closest('button')) return;
    // 보이는 자리에서 끌기 시작하되, 사용자가 움직이지 않은 축은 저장한 값을 그대로 둔다.
    const saved = savedPanels[panelId] ?? floating;
    const start = { x: event.clientX, y: event.clientY };
    const offsetX = event.clientX - floating.x;
    const offsetY = event.clientY - floating.y;
    // 한 번 가로로 옮긴 끌기는 끝까지 가로 이동이다. 누른 채 되돌아왔을 때 저장 x(화면 밖일 수 있음)로 튀지 않는다.
    let horizontal = false;
    trackPointer(
      event.pointerId,
      (pointer) => {
        const x = Math.max(
          0,
          Math.min(window.innerWidth - 120, pointer.clientX - offsetX)
        );
        const y = Math.max(
          inset?.top ?? 0,
          Math.min(
            inset?.maxY ?? window.innerHeight - 48,
            pointer.clientY - offsetY
          )
        );
        dispatch({
          type: 'MOVE',
          panelId,
          x: (horizontal ||= moved(pointer.clientX - start.x)) ? x : saved.x,
          y: moved(pointer.clientY - start.y) ? y : saved.y,
        });
      },
      (pointer) => {
        // 머리를 오른쪽 끝 40px 안에 놓으면 오른쪽 칸에 붙는다(paper-shell 부품 1)
        if (pointer.clientX > window.innerWidth - 40)
          dispatch({ type: 'DOCK', panelId });
      }
    );
  };

  const beginResize = (
    panelId: string,
    direction: string,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const floating = floatingPanels[panelId];
    if (!floating) return;
    const saved = savedPanels[panelId] ?? floating;
    const start = { x: event.clientX, y: event.clientY, panel: floating };
    let horizontal = false;
    let vertical = false;
    // 아래 막대에 눌려 240 보다 낮게 보이는 창은 그 높이가 최소다. 첫 움직임에 240 으로 튀지 않는다.
    const minHeight = Math.min(MIN_RESIZE_HEIGHT, floating.height);
    trackPointer(event.pointerId, (pointer) => {
      const dx = pointer.clientX - start.x;
      const dy = pointer.clientY - start.y;
      const west = direction.includes('w');
      const north = direction.includes('n');
      const east = direction.includes('e');
      const south = direction.includes('s');
      // 모서리를 잡아도 그 축으로 움직이기 전에는 저장한 자리·크기를 그대로 둔다.
      horizontal ||= (west || east) && moved(dx);
      vertical ||= (north || south) && moved(dy);
      // 잡은 쪽의 축만 새 값을 저장한다. 다른 축은 비켜 놓은 값이 아니라 저장한 값 그대로다.
      // 위를 잡으면 아래 끝을 고정한다. 높이가 최소·최대나 위 경계에 걸리면 y 도 멈춘다.
      const bottom = start.panel.y + start.panel.height;
      const top = Math.max(
        inset?.top ?? 0,
        bottom - clamp(start.panel.height - dy, minHeight, MAX_RESIZE_HEIGHT)
      );
      const width = clamp(
        start.panel.width + (west ? -dx : dx),
        MIN_WIDTH,
        MAX_WIDTH
      );
      dispatch({
        type: 'RESIZE',
        panelId,
        horizontal,
        width: horizontal ? width : saved.width,
        minHeight,
        height: vertical
          ? north
            ? bottom - top
            : start.panel.height + dy
          : saved.height,
        // 오른쪽을 잡으면 보이는 자리에서 늘어난다. 되살리며 당겨 보인 창도 잡은 그 자리를 저장한다.
        // 왼쪽을 잡으면 오른쪽 끝을 고정한다. 폭이 최소·최대에 걸리면 x 도 멈춘다.
        x: horizontal
          ? start.panel.x + (west ? start.panel.width - width : 0)
          : saved.x,
        y: north && vertical ? top : saved.y,
      });
    });
  };

  /**
   * 붙은 창 머리를 어느 쪽이든 6px 넘게 끌면 떼어 그 자리에서 이어 끈다(시안 _notekit.js:35-39 bindDrag onUndock).
   * 손가락·펜도 같은 길이다. 머리에 touch-action: none 이 있어야 브라우저가 화면 이동으로 가져가지 않는다.
   */
  const beginUndock = (
    panelId: string,
    event: ReactPointerEvent<HTMLElement>
  ) => {
    if (window.innerWidth < 1024) return;
    if ((event.target as HTMLElement).closest('button')) return;
    event.preventDefault();
    const start = { x: event.clientX, y: event.clientY };
    let floated = false;
    trackPointer(event.pointerId, (pointer) => {
      if (
        !floated &&
        Math.hypot(pointer.clientX - start.x, pointer.clientY - start.y) < 6
      )
        return;
      const x = Math.max(0, pointer.clientX - 100);
      const y = Math.max(inset?.top ?? 0, pointer.clientY - 20);
      dispatch(
        floated
          ? { type: 'MOVE', panelId, x, y }
          : { type: 'FLOAT', panelId, x, y }
      );
      floated = true;
    });
  };

  return { beginMove, beginResize, beginUndock };
};
