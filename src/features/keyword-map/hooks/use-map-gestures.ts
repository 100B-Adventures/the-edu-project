'use client';

import { type MouseEvent, type PointerEvent, useRef, useState } from 'react';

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
    onWheel: (event: { preventDefault: () => void; deltaY: number }) => {
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 0.12 : -0.12);
    },
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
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

  return { zoom, offset, zoomBy, handlers };
};
