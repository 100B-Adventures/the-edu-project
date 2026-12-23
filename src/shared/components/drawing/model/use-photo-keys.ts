import { useEffect, useRef } from 'react';

import {
  NUDGE_BIG_PX,
  NUDGE_PX,
  type PaperSize,
  moveBox,
} from '../lib/photo-geometry';
import type { PhotoBox, PhotoObject } from '../types';

/** 글자를 고치는 칸에 커서가 있으면 키는 그 칸의 것이다(제목에서 Delete 는 글자를 지운다, AC-85l). */
const isTyping = (target: EventTarget | null) => {
  const el = target as HTMLElement | null;
  if (!el?.tagName) return false;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable
  );
};

type Options = {
  selected: PhotoObject | null;
  paper: PaperSize;
  enabled: boolean;
  onSelect: (id: string | null) => void;
  onPatch: (id: string, after: PhotoBox) => void;
  onRemove: (id: string) => void;
};

/**
 * 고른 사진의 키보드 조작(AC-85j·85l, A308): Delete·Backspace = 빼기, 화살표 = 8px(Shift 40px) 옮기기, Esc = 고르기 풀기.
 * 고른 사진이 없으면 아무 키도 가로채지 않는다. 가로챈 키는 다른 창 단위 키 처리(노트 ←→ 쪽 넘김)로 번지지 않는다. Esc 는 전체 화면 끄기보다 먼저 고르기를 푼다.
 */
export function usePhotoKeys(options: Options) {
  const ref = useRef(options);
  ref.current = options;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { selected, paper, enabled, onSelect, onPatch, onRemove } =
        ref.current;
      if (!enabled || !selected || isTyping(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onSelect(null);
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        event.stopPropagation();
        onRemove(selected.id);
        return;
      }
      const dir = (
        {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        } as Record<string, [number, number]>
      )[event.key];
      if (!dir) return;
      event.preventDefault();
      // 노트 보기의 ←→ 쪽 넘김이 같이 받으면 고른 사진을 옮기려던 키가 다른 쪽으로 넘겨 사진이 사라져 보인다(12-18 노트 상세).
      event.stopPropagation();
      const step = event.shiftKey ? NUDGE_BIG_PX : NUDGE_PX;
      onPatch(
        selected.id,
        moveBox(selected, selected.ar, dir[0] * step, dir[1] * step, paper)
      );
    };
    // 바깥 누름 = 고르기 풀기(A303 1056): 노트 머리 글자 같은 빈 자리를 눌러도 풀린다.
    // 고른 사진·손잡이·메뉴, 단추·입력·창·알림을 누를 때는 그대로 둔다(되돌리기·펜 바꾸기 등이 고른 사진을 잃지 않게).
    const onPress = (event: PointerEvent) => {
      const { selected, enabled, onSelect } = ref.current;
      if (!enabled || !selected) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          // 필기 칸 누름은 캔버스가 직접 풀고 그 누름에는 획을 안 그린다(여기서 먼저 풀면 캔버스가 점을 찍는다).
          '[data-drawing-surface], [data-testid="note-photo-selection"], [data-testid="note-photo"], [data-handle], button, a, input, textarea, select, [role="menu"], [role="menuitem"], [role="dialog"], [role="toolbar"], .Toastify'
        )
      )
        return;
      onSelect(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('pointerdown', onPress, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('pointerdown', onPress, {
        capture: true,
      });
    };
  }, []);
}
