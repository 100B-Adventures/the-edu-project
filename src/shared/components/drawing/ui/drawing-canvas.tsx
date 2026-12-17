'use client';

import { type RefObject, useEffect, useRef } from 'react';

import { cn } from '@/shared/lib';

import { useDrawingCanvas } from '../model/use-drawing-canvas';
import type { DrawingTool, PageSize, Stroke } from '../types';

type DrawingCanvasProps = {
  strokes: Stroke[];
  tool: DrawingTool;
  color: string;
  size: number;
  pageSize: PageSize;
  onStrokeAdd: (stroke: Stroke) => void;
  onStrokeErase: (ids: string[]) => void;
  capturePointerSession?: boolean;
  /** 두 손가락 제스처 시 미완성 획 취소 콜백 등록 */
  abortDrawingRef?: RefObject<(() => void) | null>;
  /**
   * true면 손가락은 쓰지 않고 스크롤(한 손가락 끌기)·확대(두 손가락 벌리기)에 쓴다. 필기는 펜(pen)과 마우스만 한다.
   * 노트 상세·쓰기·풀이 칸이 켠다. 기본(false)은 예전처럼 캔버스 위 손가락 제스처를 막는다(PDF·패널은 자기 제스처를 쓴다).
   */
  touchGestures?: boolean;
  className?: string;
};

/** 캔버스를 품은 스크롤 영역(없으면 창). 손가락 한 개로 스크롤할 때 움직일 대상이다. */
function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight
    )
      return node;
  }
  return null;
}

function isStylusTouch(touch: Touch): boolean {
  return (touch as Touch & { touchType?: string }).touchType === 'stylus';
}

export function DrawingCanvas({
  strokes,
  tool,
  color,
  size,
  pageSize,
  onStrokeAdd,
  onStrokeErase,
  capturePointerSession,
  abortDrawingRef,
  touchGestures = false,
  className,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const {
    handlePointerUp,
    handlePointerCancel,
    handlePointerLeave,
    abortActiveStroke,
  } = useDrawingCanvas({
    canvasRef,
    strokes,
    tool,
    color,
    size,
    pageSize,
    onStrokeAdd,
    onStrokeErase,
    capturePointerSession,
  });

  /**
   * iPadOS Scribble가 pointer 이벤트를 삼키는 WebKit 버그 우회.
   * @see https://mikepk.com/2020/10/iOS-safari-scribble-bug/
   */
  useEffect(() => {
    if (!abortDrawingRef) return;
    abortDrawingRef.current = abortActiveStroke;
    return () => {
      abortDrawingRef.current = null;
    };
  }, [abortDrawingRef, abortActiveStroke]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch && isStylusTouch(touch)) {
        e.preventDefault();
      }
    };

    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => canvas.removeEventListener('touchmove', onTouchMove);
  }, []);

  /**
   * 손가락 한 개 끌기 = 스크롤. 펜이 닿는 캔버스는 touch-action 으로 브라우저 스크롤을 막아 두어야 해서(펜 끌기가 스크롤로 먹히지 않게)
   * 손가락 스크롤은 직접 옮긴다. 두 손가락은 touch-action: pinch-zoom 으로 브라우저가 확대한다.
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !touchGestures) return;
    let lastY: number | null = null;
    let target: HTMLElement | null = null;
    const touches = new Set<number>();
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touches.add(e.pointerId);
      lastY = touches.size === 1 ? e.clientY : null;
      target = findScrollParent(canvas);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || lastY === null) return;
      const dy = lastY - e.clientY;
      lastY = e.clientY;
      if (target) target.scrollTop += dy;
      else window.scrollBy(0, dy);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touches.delete(e.pointerId);
      lastY = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, [touchGestures]);

  const cursorClass = tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair';

  return (
    <canvas
      ref={canvasRef}
      data-drawing-surface
      width={pageSize.width}
      height={pageSize.height}
      className={cn('absolute inset-0 touch-none', cursorClass, className)}
      style={{
        width: pageSize.width,
        height: pageSize.height,
        // 손가락 제스처를 켜면 두 손가락 확대(pinch-zoom)만 브라우저에 맡기고, 한 손가락·펜의 끌기는 받는다.
        touchAction: touchGestures ? 'pinch-zoom' : 'none',
      }}
      onPointerUp={(e) => handlePointerUp(e.nativeEvent)}
      onPointerCancel={(e) => handlePointerCancel(e.nativeEvent)}
      onPointerLeave={(e) => handlePointerLeave(e.nativeEvent)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
