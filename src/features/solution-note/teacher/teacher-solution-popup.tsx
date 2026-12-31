import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

export type Point = { x: number; y: number };

const stop = (event: MouseEvent) => event.stopPropagation();

/** 1024 이상: 표식 옆 28px(오른쪽 절반이면 왼쪽). 옆이 다른 표식을 덮으면 아래로 간다. */
export const PinBubble = ({
  at,
  others,
  paper,
  label,
  children,
}: {
  at: Point;
  others: Point[];
  paper: { width: number; height: number };
  label: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 288, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setSize((now) =>
        now.width === el.offsetWidth && now.height === el.offsetHeight
          ? now
          : { width: el.offsetWidth, height: el.offsetHeight }
      );
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const cx = at.x * paper.width;
  const cy = at.y * paper.height;
  const { width, height } = size;
  let left = at.x > 0.5 ? cx - 28 - width : cx + 28;
  let top = Math.max(0, Math.min(cy - height / 2, paper.height - height));
  const covers = others.some((other) => {
    const x = other.x * paper.width;
    return (
      Math.abs(other.y * paper.height - (top + height / 2)) < height / 2 + 18 &&
      x + 18 > left &&
      x - 18 < left + width
    );
  });
  if (covers) {
    left = cx - width / 2;
    top = cy + 28;
  }
  left = Math.max(8, Math.min(left, paper.width - width - 8));
  useEffect(() => {
    if (height === 0) return;
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [at.x, at.y, height]);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      data-testid="teacher-pin-box"
      data-shape="bubble"
      onClick={stop}
      style={{ left, top }}
      className="border-line-line1 shadow-popover rounded-card absolute z-30 w-72 max-w-full cursor-auto border bg-white p-3"
    >
      {children}
    </div>
  );
};

/** 1023 이하: 아래 탭 위 8px 시트. 자판이 올라오면 그 위로 올라간다. */
export const PinSheet = ({
  label,
  marker,
  focusKey,
  children,
}: {
  label: string;
  marker: () => HTMLElement | null;
  /** 열린 자리가 바뀌면 다시 스크롤한다. */
  focusKey: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const sync = () =>
      setKeyboard(
        Math.max(
          0,
          Math.round(window.innerHeight - view.height - view.offsetTop)
        )
      );
    sync();
    view.addEventListener('resize', sync);
    view.addEventListener('scroll', sync);
    return () => {
      view.removeEventListener('resize', sync);
      view.removeEventListener('scroll', sync);
    };
  }, []);
  useEffect(() => {
    const target = marker()?.getBoundingClientRect();
    const sheet = ref.current?.getBoundingClientRect();
    if (!target || !sheet) return;
    const y = target.top + target.height / 2;
    if (y > sheet.top - 40 || y < 110) {
      window.scrollBy?.(0, y - (sheet.top + 64) / 2);
    }
  }, [marker, focusKey, keyboard]);
  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      data-testid="teacher-pin-box"
      data-shape="sheet"
      onClick={stop}
      style={keyboard > 0 ? { bottom: keyboard + 8 } : undefined}
      className="border-line-line1 shadow-popover rounded-card bottom-odok-tabbar-total shell:bottom-2 fixed inset-x-2 z-(--z-layer-sheet) mb-2 max-h-[46vh] overflow-auto border bg-white p-4"
    >
      {children}
    </div>,
    document.body
  );
};
