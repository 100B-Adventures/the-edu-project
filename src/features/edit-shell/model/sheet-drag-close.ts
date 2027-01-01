import type { PointerEvent as ReactPointerEvent } from 'react';

/** 손잡이를 이만큼(px) 넘게 내리면 닫는다. */
export const SHEET_CLOSE_DRAG = 80;

/**
 * 1023 이하 아래 시트: 손잡이·머리를 아래로 끌면 시트가 따라 내려오고, 충분히 내리고 떼면 닫는다.
 * 덜 내렸거나 브라우저가 가져가면(pointercancel) 제자리로 돌아온다.
 */
export const beginSheetDragClose = (
  event: ReactPointerEvent<HTMLElement>,
  onClose: () => void
) => {
  if (window.innerWidth >= 1024 || event.button !== 0) return;
  if ((event.target as HTMLElement).closest('button')) return;
  const sheet = event.currentTarget.closest('section');
  if (!sheet) return;
  const { pointerId, clientY: startY } = event;
  const move = (pointer: PointerEvent) => {
    if (pointer.pointerId !== pointerId) return;
    // 누른 단추가 없는 이동 = 떼는 신호를 놓쳤다. 닫지 않고 끝낸다.
    if (pointer.buttons === 0) return stop(pointer);
    const down = Math.max(0, pointer.clientY - startY);
    sheet.style.transform = down ? `translateY(${down}px)` : '';
  };
  const stop = (pointer: PointerEvent) => {
    if (pointer.pointerId !== pointerId) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    sheet.style.transform = '';
    if (
      pointer.type === 'pointerup' &&
      pointer.clientY - startY > SHEET_CLOSE_DRAG
    )
      onClose();
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
};
