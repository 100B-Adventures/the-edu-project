'use client';

import {
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useRef,
  useState,
} from 'react';

type Position = { x: number; y: number };

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.5;
/** 이만큼(px) 움직이기 전까지는 누름이다. 손가락은 마우스보다 더 흔들린다. */
const DRAG_SLOP = 5;
const TOUCH_DRAG_SLOP = 10;

const clampZoom = (value: number) =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

/**
 * 키워드 지도의 끌기·두 손가락 확대·휠 확대.
 * 포인터는 끌기가 시작된 뒤에만 잡는다. 누르자마자 잡으면 마우스 click 이 점이 아니라 svg 로 간다.
 */
export const useMapGestures = () => {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Position>({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, Position>());
  const lastPinchDistance = useRef<number | null>(null);
  const dragging = useRef(false);

  const zoomBy = (delta: number) =>
    setZoom((current) => clampZoom(current + delta));

  /**
   * svg 에 붙인다. React 의 onWheel 은 passive 라 preventDefault 가 안 들어 직접 등록한다.
   * 그림이 사라지면(목록 보기) pointerup 이 오지 않으므로 포인터 기록도 여기서 비운다.
   */
  const attach = useCallback((node: SVGSVGElement | null) => {
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((current) =>
        clampZoom(current + (event.deltaY < 0 ? 0.12 : -0.12))
      );
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    const active = pointers.current;
    return () => {
      node.removeEventListener('wheel', onWheel);
      active.clear();
      lastPinchDistance.current = null;
      dragging.current = false;
    };
  }, []);

  const release = (pointerId: number) => {
    pointers.current.delete(pointerId);
    if (pointers.current.size < 2) lastPinchDistance.current = null;
  };

  const startDrag = (target: Element) => {
    dragging.current = true;
    for (const pointerId of pointers.current.keys())
      target.setPointerCapture?.(pointerId);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      // 마우스는 왼쪽 단추만. 오른쪽 메뉴가 pointerup 을 삼키면 지도가 따라다닌다.
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (pointers.current.size === 0) dragging.current = false;
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      if (pointers.current.size > 1) startDrag(event.currentTarget);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      // 끌기 전에는 previous 가 누른 자리 그대로라, 문턱을 넘는 순간 그동안의 이동이 한 번에 반영된다.
      const previous = pointers.current.get(event.pointerId);
      if (!previous) return;
      const moved = Math.hypot(
        event.clientX - previous.x,
        event.clientY - previous.y
      );
      if (!dragging.current) {
        const slop =
          event.pointerType === 'touch' ? TOUCH_DRAG_SLOP : DRAG_SLOP;
        if (moved < slop) return;
        startDrag(event.currentTarget);
      }
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      const [first, second, third] = [...pointers.current.values()];
      if (!first || third) return;
      if (!second) {
        setOffset((current) => ({
          x: current.x + (event.clientX - previous.x) / 4,
          y: current.y + (event.clientY - previous.y) / 4,
        }));
        return;
      }
      const distance = Math.hypot(first.x - second.x, first.y - second.y);
      if (lastPinchDistance.current !== null)
        zoomBy((distance - lastPinchDistance.current) / 180);
      lastPinchDistance.current = distance;
    },
    onPointerUp: (event: PointerEvent<SVGSVGElement>) =>
      release(event.pointerId),
    onPointerCancel: (event: PointerEvent<SVGSVGElement>) =>
      release(event.pointerId),
    // 잡기 전에 그림 밖으로 나가면 pointerup 이 오지 않는다. 남겨 두면 다음 누름이 두 손가락으로 보인다.
    onPointerLeave: (event: PointerEvent<SVGSVGElement>) => {
      if (!event.currentTarget.hasPointerCapture?.(event.pointerId))
        release(event.pointerId);
    },
    // 끌고 놓을 때 따라오는 click 은 점까지 보내지 않는다.
    onClickCapture: (event: MouseEvent<SVGSVGElement>) => {
      if (!dragging.current) return;
      dragging.current = false;
      event.stopPropagation();
    },
  };

  return { zoom, offset, zoomBy, attach, handlers };
};
