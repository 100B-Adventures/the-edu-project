import { useEffect, useReducer, useRef } from 'react';

/**
 * 누르고 있는 동안(펜·손가락·마우스)에는 앞 값을 그대로 돌려주고, 다 떼면 새 값을 돌려준다.
 * 늦게 온 응답이 필기판 자리를 바꿔 긋던 획이 어긋나는 것을 막을 때 쓴다.
 */
export const useHeldWhilePressed = <T>(value: T): T => {
  /** 누르고 있는 번호와 그 종류(pen·touch·mouse). */
  const pressed = useRef(new Map<number, string>());
  const held = useRef(value);
  const latest = useRef(value);
  latest.current = value;
  if (pressed.current.size === 0) held.current = value;
  const [, redraw] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    const ids = pressed.current;
    let timer = 0;
    // 떼기 이벤트의 다른 처리(획 마무리)가 끝난 다음에 다시 그린다. 바로 그리면 획 끝 점이 바뀐 자리로 찍힌다.
    const release = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (pressed.current.size === 0 && held.current !== latest.current)
          redraw();
      });
    };
    const down = (event: PointerEvent) => {
      // 같은 종류의 첫 접촉(isPrimary)이 새로 왔으면 남은 번호는 뗌을 놓친 것이다(pointer-contacts.ts 와 같은 규칙).
      if (event.isPrimary)
        for (const [id, type] of ids)
          if (type === event.pointerType) ids.delete(id);
      ids.set(event.pointerId, event.pointerType);
    };
    const end = (event: PointerEvent) => {
      ids.delete(event.pointerId);
      if (ids.size === 0) release();
    };
    // 창을 벗어난 사이의 떼기는 오지 않는다.
    const blur = () => {
      ids.clear();
      release();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    window.addEventListener('blur', blur);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      window.removeEventListener('blur', blur);
    };
  }, []);

  return held.current;
};
