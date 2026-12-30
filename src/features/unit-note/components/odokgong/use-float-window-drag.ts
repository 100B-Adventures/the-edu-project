import { useCallback, useEffect, useState } from 'react';

type Position = { left: number; top: number };

/** 따라오는 앱 머리줄의 아래 끝. 창이 그 뒤로 들어가면 창 머리를 다시 잡을 수 없다. */
const topLimit = () => {
  // 숨은 머리줄(높이 0)은 건너뛰고 화면에 보이는 첫 머리줄을 쓴다.
  const bar = Array.from(document.querySelectorAll('[data-ink-top-bar]'))
    .map((node) => node.getBoundingClientRect())
    .find((rect) => rect.height > 0);
  return Math.max(0, bar?.bottom ?? 0);
};

/** 창 전체가 화면 안(머리줄 아래)에 남는 자리(A128). 화면보다 큰 창은 왼쪽 위를 맞춘다. */
const within = (
  { left, top }: Position,
  box: { width: number; height: number }
): Position => ({
  left: Math.max(0, Math.min(window.innerWidth - box.width, left)),
  top: Math.max(topLimit(), Math.min(window.innerHeight - box.height, top)),
});

/**
 * 시안 note-view: 1024 이상에서는 머리줄(⋮⋮)을 잡고 창을 옮길 수 있다. 미만은 아래 시트라 옮기지 않는다.
 * 옮긴 창은 끌 때도, 크게·펴기나 화면 크기가 바뀐 뒤에도 화면 밖으로 나가지 않는다.
 */
export const useFloatWindowDrag = () => {
  const [pos, setPos] = useState<Position | null>(null);
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [wide, setWide] = useState(true);
  const moved = pos !== null;

  // 옮긴 자리는 1024 이상에서만 쓴다. 태블릿을 세로로 돌리면 아래 시트는 제 자리에 선다.
  useEffect(() => {
    const read = () => setWide(window.innerWidth >= 1024);
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);

  const keepInside = useCallback(() => {
    if (!node || window.innerWidth < 1024) return;
    const box = node.getBoundingClientRect();
    setPos((current) => {
      if (!current) return current;
      const next = within(current, box);
      return next.left === current.left && next.top === current.top
        ? current
        : next;
    });
  }, [node]);

  useEffect(() => {
    if (!node || !moved) return;
    const observer = new ResizeObserver(keepInside);
    observer.observe(node);
    window.addEventListener('resize', keepInside);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', keepInside);
    };
  }, [node, moved, keepInside]);

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth < 1024) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    const dx = event.clientX - box.left;
    const dy = event.clientY - box.top;
    const handle = event.currentTarget;
    handle.setPointerCapture?.(event.pointerId);
    const move = (next: PointerEvent) =>
      setPos(within({ left: next.clientX - dx, top: next.clientY - dy }, box));
    // 포인터 캡처가 안 되는 환경(합성 마우스 등)에서도 따라오도록 창 전체에서 듣는다.
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
  };

  return { pos: wide ? pos : null, ref: setNode, startDrag };
};
