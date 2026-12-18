'use client';

import { type RefObject, useEffect, useRef } from 'react';

import { cn } from '@/shared/lib';

import {
  type PhotoPointer,
  TAP_MAX_MS,
  TAP_MOVE_PX,
  useDrawingCanvas,
} from '../model/use-drawing-canvas';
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
  /**
   * '손가락으로 쓰기'(AC-85o). true 면 한 손가락이 펜처럼 쓰고 두 손가락이 스크롤·확대한다.
   * false 면 touchGestures 일 때 한 손가락 = 스크롤, 두 손가락 = 확대(PR #879).
   */
  fingerWrite?: boolean;
  /** 주어지면 지우개가 문지른 자리만 지우고, 문지름이 끝날 때 최종 획 목록을 한 번 넘긴다(AC-85p). */
  onStrokesCommit?: (next: Stroke[]) => void;
  /** 쓰기·지우기를 시작한 입력 종류(측정 이벤트용). */
  onInputStart?: (pointerType: 'pen' | 'mouse' | 'touch') => void;
  /** 사진 개체 고르기 연결(AC-85i). 없으면 사진이 없는 화면(풀이 등)과 같게 움직인다. */
  photoPointer?: PhotoPointer;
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
  fingerWrite = false,
  onStrokesCommit,
  onInputStart,
  photoPointer,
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
    onStrokesCommit,
    fingerWrite,
    onInputStart,
    photoPointer,
  });
  const photoPointerRef = useRef(photoPointer);
  photoPointerRef.current = photoPointer;
  const toolRef = useRef(tool);
  toolRef.current = tool;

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
    // 접점마다 마지막 y. 손가락으로 쓰기가 꺼져 있으면 한 손가락, 켜져 있으면 두 손가락의 가운데가 움직인 만큼 스크롤한다.
    const touches = new Map<number, number>();
    // 손가락이 쓰지 않는 기기의 짧은 누름 = 사진 고르기·풀기(AC-85i). 손가락이 둘 이상 닿았거나 끌었으면 누름이 아니다.
    let tap: { x: number; y: number; t: number; multi: boolean } | null = null;
    let target: HTMLElement | null = null;
    const scrollBy = (dy: number) => {
      if (target) target.scrollTop += dy;
      else window.scrollBy(0, dy);
    };
    const scrolls = () => touches.size === (fingerWrite ? 2 : 1);
    const centroid = () => {
      let sum = 0;
      touches.forEach((y) => (sum += y));
      return sum / touches.size;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, e.clientY);
      target = findScrollParent(canvas);
      tap =
        touches.size === 1
          ? { x: e.clientX, y: e.clientY, t: performance.now(), multi: false }
          : tap && { ...tap, multi: true };
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !touches.has(e.pointerId)) return;
      const before = scrolls() ? centroid() : null;
      touches.set(e.pointerId, e.clientY);
      if (before === null || !scrolls()) return;
      scrollBy(before - centroid());
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touches.delete(e.pointerId);
      const start = tap;
      if (touches.size === 0) tap = null;
      const pointer = photoPointerRef.current;
      if (
        !start ||
        start.multi ||
        touches.size > 0 ||
        fingerWrite ||
        !pointer ||
        e.type === 'pointercancel' ||
        toolRef.current === 'eraser' ||
        Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_MOVE_PX ||
        performance.now() - start.t > TAP_MAX_MS
      )
        return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointer.onSelect(
        pointer.hit(
          (e.clientX - rect.left) / rect.width,
          (e.clientY - rect.top) / rect.height
        )
      );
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
  }, [touchGestures, fingerWrite]);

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
