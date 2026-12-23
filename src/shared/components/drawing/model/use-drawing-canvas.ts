import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { createId } from '@/shared/lib/create-id';

import { ensureMinPoints } from '../lib/ensure-stroke-points';
import {
  beginCaptureStroke,
  capturePhase,
  capturePointerEvent,
  flushStrokeCapture,
} from '../lib/pointer-session-capture';
import {
  renderSingleStroke,
  renderStrokes,
  strokeLayoutHeight,
  strokesSignature,
} from '../lib/render-strokes';
import { appendPointerInput } from '../lib/stroke-input';
import type { DrawingTool, PageSize, Point, Stroke } from '../types';
import { useEraseGesture } from './use-erase-gesture';

export { renderStrokes } from '../lib/render-strokes';

/** 컴파일 오류 시 /test-drawing 전체 500 — 동일 스코프 `const canvas` 중복 선언 금지. docs/drawing-internal-server-error.md */
const ERASER_RADIUS = 12;

/** 손바닥 판정: 접촉이 넓으면 무시(FDD §7.3). 환경이 값을 못 주면(0) 이 규칙을 건너뛴다. */
const PALM_AREA_PX2 = 1600;
/** 펜이 최근 이 시간 안에 닿았으면 손가락은 모두 무시(손바닥 오작동의 1차 방어). */
const PEN_RECENT_MS = 500;

function isPalm(e: PointerEvent): boolean {
  return e.width > 0 && e.height > 0 && e.width * e.height > PALM_AREA_PX2;
}

function isPrimaryButtonDown(e: PointerEvent): boolean {
  return (e.buttons & 1) === 1;
}

/** iPad: Scribble 활성 시에도 펜이 눌린 상태인지 */
function isPenContact(e: PointerEvent): boolean {
  if (e.pointerType !== 'pen') return isPrimaryButtonDown(e);
  return e.pressure > 0 || isPrimaryButtonDown(e);
}

function strokePressure(e: PointerEvent): number {
  return e.pressure > 0 ? e.pressure : 0.5;
}

/** 누름이 이 거리(px) 이하로 움직이고 이 시간(ms) 안에 떼면 획이 아니라 '짧은 누름'이다(FDD §7.3, 시작값). */
export const TAP_MOVE_PX = 6;
export const TAP_MAX_MS = 300;

/**
 * 사진 고르기 연결(AC-85i). 펜 끝은 사진을 고르지 않고, 마우스·손가락의 짧은 누름만 고른다.
 * hit 는 캔버스 안 0~1 좌표가 안 고른 사진 위인지 돌려준다.
 */
export type PhotoPointer = {
  hit: (nx: number, ny: number) => string | null;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

type UseDrawingCanvasOptions = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  strokes: Stroke[];
  tool: DrawingTool;
  color: string;
  size: number;
  pageSize: PageSize;
  onStrokeAdd: (stroke: Stroke) => void;
  onStrokeErase: (ids: string[]) => void;
  /** true면 획 완료 시 /api/drawing-session-ingest 로 전송 */
  capturePointerSession?: boolean;
  /** 주어지면 지우개가 문지른 자리만 도려내고(AC-85p), 문지름이 끝날 때 최종 획 목록을 한 번 넘긴다. 없으면 획을 통째로 지운다(PDF 패널 등). */
  onStrokesCommit?: (next: Stroke[]) => void;
  /** 손가락 한 개로 쓰는가(AC-85o). false 면 손가락은 쓰지 않는다. */
  fingerWrite?: boolean;
  /** 획·지우기를 시작한 입력 종류(측정 이벤트 note_first_stroke 용). */
  onInputStart?: (pointerType: 'pen' | 'mouse' | 'touch') => void;
  photoPointer?: PhotoPointer;
};

export function useDrawingCanvas({
  canvasRef,
  strokes,
  tool,
  color,
  size,
  pageSize,
  onStrokeAdd,
  onStrokeErase,
  capturePointerSession = false,
  onStrokesCommit,
  fingerWrite = false,
  onInputStart,
  photoPointer,
}: UseDrawingCanvasOptions) {
  const photoPointerRef = useRef(photoPointer);
  photoPointerRef.current = photoPointer;
  /** 마우스·손가락 누름의 시작(짧은 누름 판정용). 펜은 기록하지 않는다. */
  const tapStartRef = useRef<{
    x: number;
    y: number;
    t: number;
    wasSelected: boolean;
  } | null>(null);
  const capturePointerSessionRef = useRef(capturePointerSession);
  capturePointerSessionRef.current = capturePointerSession;
  const fingerWriteRef = useRef(fingerWrite);
  fingerWriteRef.current = fingerWrite;
  const onInputStartRef = useRef(onInputStart);
  onInputStartRef.current = onInputStart;
  const lastPenAtRef = useRef(0);
  const touchIdsRef = useRef(new Set<number>());
  const onStrokesCommitRef = useRef(onStrokesCommit);
  onStrokesCommitRef.current = onStrokesCommit;

  /** 펜·마우스는 늘 쓴다. 손가락은 '손가락으로 쓰기'가 켜졌을 때만, 손바닥·펜 직후 접촉은 무시한다(FDD §7.3). */
  const isDrawablePointer = useCallback((e: PointerEvent): boolean => {
    if (e.pointerType === 'pen' || e.pointerType === 'mouse') return true;
    if (e.pointerType !== 'touch' || !fingerWriteRef.current) return false;
    if (isPalm(e)) return false;
    if (performance.now() - lastPenAtRef.current < PEN_RECENT_MS) return false;
    return true;
  }, []);
  const isDrawingRef = useRef(false);
  const currentPointsRef = useRef<Point[]>([]);
  const strokeIdRef = useRef('');
  const activePointerIdRef = useRef<number | null>(null);
  /** 획 시작 시 rect 고정 — 빠른 획 좌표·앞부분 샘플 일관 */
  const strokeRectRef = useRef<DOMRectReadOnly | null>(null);
  const sampleOptsRef = useRef({
    normalized: true as const,
    pageWidth: pageSize.width,
    pageHeight: pageSize.height,
  });

  const strokesRef = useRef(strokes);
  /** persistStroke 직후 React props 동기화 전까지만 캐시 유지용 */
  const localPendingStrokeIdRef = useRef<string | null>(null);
  const committedLayerRef = useRef<HTMLCanvasElement | null>(null);
  const committedCacheRef = useRef({
    signature: '',
    width: 0,
    height: 0,
  });

  const onStrokeAddRef = useRef(onStrokeAdd);
  onStrokeAddRef.current = onStrokeAdd;

  const toolRef = useRef(tool);
  toolRef.current = tool;

  const colorRef = useRef(color);
  colorRef.current = color;

  const sizeRef = useRef(size);
  sizeRef.current = size;

  const getNormalizedCoords = useCallback(
    (e: PointerEvent) => {
      const rect =
        strokeRectRef.current ?? canvasRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return { x: 0, y: 0 };
      return {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      };
    },
    [canvasRef]
  );

  const rebuildCommittedLayer = useCallback(
    (savedStrokes: Stroke[], width: number, height: number) => {
      let layer = committedLayerRef.current;
      if (!layer) {
        layer = document.createElement('canvas');
        committedLayerRef.current = layer;
      }
      if (layer.width !== width) layer.width = width;
      if (layer.height !== height) layer.height = height;

      const layerCtx = layer.getContext('2d');
      if (!layerCtx) return;

      layerCtx.clearRect(0, 0, width, height);
      for (const stroke of savedStrokes) {
        renderSingleStroke(layerCtx, stroke, width, height);
      }
      layerCtx.globalAlpha = 1;

      committedCacheRef.current = {
        signature: strokesSignature(savedStrokes),
        width,
        height,
      };
    },
    []
  );

  const paintStrokes = useCallback(
    (strokeList: Stroke[], liveStrokeId?: string | null) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx || !canvas) return;

      const { width, height } = canvas;

      if (!liveStrokeId) {
        renderStrokes(ctx, strokeList);
        rebuildCommittedLayer(strokeList, width, height);
        return;
      }

      const savedStrokes = strokesRef.current;
      const cache = committedCacheRef.current;
      if (
        cache.signature !== strokesSignature(savedStrokes) ||
        cache.width !== width ||
        cache.height !== height
      ) {
        rebuildCommittedLayer(savedStrokes, width, height);
      }

      ctx.clearRect(0, 0, width, height);
      const layer = committedLayerRef.current;
      if (layer) ctx.drawImage(layer, 0, 0);

      const liveStroke = strokeList.find((s) => s.id === liveStrokeId);
      if (liveStroke) {
        renderSingleStroke(ctx, liveStroke, width, height);
      }
      ctx.globalAlpha = 1;
    },
    [canvasRef, rebuildCommittedLayer]
  );

  const renderLiveStroke = useCallback(() => {
    if (currentPointsRef.current.length === 0) return;

    const liveStroke: Stroke = {
      id: strokeIdRef.current,
      pageNumber: 0,
      points: currentPointsRef.current,
      color: colorRef.current,
      size: sizeRef.current,
      tool: toolRef.current,
      layoutHeight: pageSize.height,
      layoutWidth: pageSize.width,
    };
    paintStrokes([...strokesRef.current, liveStroke], strokeIdRef.current);
  }, [paintStrokes, pageSize.height, pageSize.width]);

  const releaseCapture = useCallback(
    (pointerId: number) => {
      const canvas = canvasRef.current;
      if (canvas?.hasPointerCapture(pointerId)) {
        try {
          canvas.releasePointerCapture(pointerId);
        } catch {
          /* ignore */
        }
      }
    },
    [canvasRef]
  );

  const persistStroke = useCallback(
    (points: Point[]) => {
      if (points.length === 0) return;

      const normalized = ensureMinPoints(points, pageSize, sizeRef.current);
      const stroke: Stroke = {
        id: strokeIdRef.current,
        pageNumber: 0,
        points: normalized,
        color: colorRef.current,
        size: sizeRef.current,
        tool: toolRef.current,
        layoutHeight: pageSize.height,
        layoutWidth: pageSize.width,
      };

      localPendingStrokeIdRef.current = stroke.id;
      strokesRef.current = [...strokesRef.current, stroke];
      paintStrokes(strokesRef.current);
      onStrokeAddRef.current(stroke);

      if (capturePointerSessionRef.current) {
        const canvas = canvasRef.current;
        flushStrokeCapture({
          strokeId: stroke.id,
          tool: stroke.tool,
          pointCount: stroke.points.length,
          canvasWidth: canvas?.width ?? pageSize.width,
          canvasHeight: canvas?.height ?? pageSize.height,
        });
      }
    },
    [paintStrokes, pageSize, canvasRef]
  );

  const saveCurrentStroke = useCallback(
    (endPoint?: Point) => {
      const points = [...currentPointsRef.current];
      if (points.length === 0) return;

      if (endPoint) {
        const last = points[points.length - 1];
        if (!last || last.x !== endPoint.x || last.y !== endPoint.y) {
          points.push(endPoint);
        }
      }

      currentPointsRef.current = [];
      persistStroke(points);
    },
    [persistStroke]
  );

  const resetDrawingState = useCallback(() => {
    isDrawingRef.current = false;
    activePointerIdRef.current = null;
    currentPointsRef.current = [];
    strokeRectRef.current = null;
  }, []);

  /** 두 손가락 제스처 시작 시 미완성 획을 버림 (저장하지 않음) */
  const abortActiveStroke = useCallback(() => {
    if (!isDrawingRef.current) return;
    const pointerId = activePointerIdRef.current;
    if (pointerId !== null) releaseCapture(pointerId);
    currentPointsRef.current = [];
    resetDrawingState();
    paintStrokes(strokesRef.current);
  }, [releaseCapture, resetDrawingState, paintStrokes]);

  const appendFromEvent = useCallback((e: PointerEvent) => {
    const rect = strokeRectRef.current;
    if (!rect) return;
    currentPointsRef.current = appendPointerInput(
      currentPointsRef.current,
      e,
      rect,
      sampleOptsRef.current
    );
  }, []);

  const beginStroke = useCallback(
    (e: PointerEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return false;

      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;

      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }

      strokeRectRef.current = rect;
      sampleOptsRef.current = {
        normalized: true,
        pageWidth: pageSize.width,
        pageHeight: pageSize.height,
      };
      strokeIdRef.current = createId();
      if (capturePointerSessionRef.current) {
        beginCaptureStroke();
        capturePointerEvent(e, 'pointerdown');
      }

      let points = appendPointerInput([], e, rect, sampleOptsRef.current);
      if (points.length === 0) {
        const { x, y } = getNormalizedCoords(e);
        points = [{ x, y, pressure: strokePressure(e) }];
      }

      currentPointsRef.current = points;
      activePointerIdRef.current = e.pointerId;
      isDrawingRef.current = true;
      return true;
    },
    [canvasRef, pageSize.width, pageSize.height, getNormalizedCoords]
  );

  const finishStroke = useCallback(
    (e: PointerEvent) => {
      if (!isDrawingRef.current) return;
      if (activePointerIdRef.current !== e.pointerId) return;

      const pointerId = activePointerIdRef.current;
      releaseCapture(pointerId);
      if (capturePointerSessionRef.current) {
        capturePointerEvent(e, 'pointerup');
      }
      // 짧은 누름(마우스·손가락)은 획이 아니다: 사진 위면 그 사진을 고르고, 고른 사진이 있었으면 고르기를 푼다(진행 중이던 임시 획은 기록 없이 버린다).
      const tap = tapStartRef.current;
      tapStartRef.current = null;
      const rect = strokeRectRef.current;
      const pointer = photoPointerRef.current;
      if (
        tap &&
        pointer &&
        rect &&
        e.pointerType !== 'pen' &&
        e.type !== 'pointercancel' &&
        Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= TAP_MOVE_PX &&
        performance.now() - tap.t <= TAP_MAX_MS
      ) {
        const id = pointer.hit(
          (e.clientX - rect.left) / rect.width,
          (e.clientY - rect.top) / rect.height
        );
        if (id || tap.wasSelected) {
          currentPointsRef.current = [];
          resetDrawingState();
          paintStrokes(strokesRef.current);
          pointer.onSelect(id);
          return;
        }
      }
      appendFromEvent(e);
      saveCurrentStroke();
      resetDrawingState();
    },
    [
      releaseCapture,
      appendFromEvent,
      resetDrawingState,
      saveCurrentStroke,
      paintStrokes,
    ]
  );

  /** 다른 pointerId가 down될 때만 호출 — 획을 분리 저장 */
  const finishStrokeAtLastPoint = useCallback(() => {
    if (!isDrawingRef.current) return;

    const pointerId = activePointerIdRef.current;
    if (pointerId !== null) releaseCapture(pointerId);

    if (capturePointerSessionRef.current) {
      capturePhase('finishAtLastPoint');
    }
    saveCurrentStroke();
    resetDrawingState();
  }, [releaseCapture, resetDrawingState, saveCurrentStroke]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || pageSize.width === 0) return;
    let needsRedraw = false;
    if (canvas.width !== pageSize.width) {
      canvas.width = pageSize.width;
      needsRedraw = true;
    }
    if (canvas.height !== pageSize.height) {
      canvas.height = pageSize.height;
      needsRedraw = true;
    }
    if (needsRedraw) {
      committedCacheRef.current = { signature: '', width: 0, height: 0 };
      paintStrokes(strokesRef.current);
    }
  }, [pageSize, canvasRef, paintStrokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0) return;
    if (isDrawingRef.current) return;

    if (strokes.length < strokesRef.current.length) {
      const pendingId = strokesRef.current[strokes.length]?.id;
      const awaitingLocalAdd =
        pendingId !== undefined &&
        pendingId === localPendingStrokeIdRef.current &&
        strokes.length > 0 &&
        strokes.every((s, i) => s.id === strokesRef.current[i]?.id);

      if (awaitingLocalAdd) {
        paintStrokes(strokesRef.current);
        return;
      }
    }

    localPendingStrokeIdRef.current = null;
    strokesRef.current = strokes;
    paintStrokes(strokes);
  }, [strokes, paintStrokes, canvasRef]);

  const eraseAtPoint = useCallback(
    (x: number, y: number) => {
      const toEraseIds: string[] = [];
      for (const s of strokesRef.current) {
        const layoutH = strokeLayoutHeight(s, pageSize.width, pageSize.height);
        const hit = (s.points ?? []).some((p) => {
          const dx = (p.x - x) * pageSize.width;
          const dy = p.y * layoutH - y * pageSize.height;
          return dx * dx + dy * dy < ERASER_RADIUS * ERASER_RADIUS;
        });
        if (hit) toEraseIds.push(s.id);
      }
      if (toEraseIds.length === 0) return;

      const toEraseSet = new Set(toEraseIds);
      strokesRef.current = strokesRef.current.filter(
        (s) => !toEraseSet.has(s.id)
      );
      localPendingStrokeIdRef.current = null;
      paintStrokes(strokesRef.current);
      onStrokeErase(toEraseIds);
    },
    [pageSize.width, pageSize.height, onStrokeErase, paintStrokes]
  );

  /** 부분 지우기(AC-85p): 문지른 자리만 도려내 화면에 먼저 보이고, 뗄 때 기록 한 줄로 닫는다. */
  const partialErase = Boolean(onStrokesCommit);
  const eraseGesture = useEraseGesture({
    getStrokes: () => strokesRef.current,
    paintLocal: (next) => {
      strokesRef.current = next;
      localPendingStrokeIdRef.current = null;
      paintStrokes(next);
    },
    pageSize,
    onCommit: (next) => onStrokesCommitRef.current?.(next),
  });
  const eraseGestureRef = useRef(eraseGesture);
  eraseGestureRef.current = eraseGesture;
  const partialEraseRef = useRef(partialErase);
  partialEraseRef.current = partialErase;

  const eraseAt = useCallback(
    (x: number, y: number) => {
      if (partialEraseRef.current) eraseGestureRef.current.rub(x, y);
      else eraseAtPoint(x, y);
    },
    [eraseAtPoint]
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent) => {
      if (!isDrawablePointer(e)) return;
      const { x, y } = getNormalizedCoords(e);

      if (toolRef.current === 'eraser') {
        if (partialEraseRef.current) eraseGestureRef.current.begin();
        onInputStartRef.current?.(e.pointerType as 'pen' | 'mouse' | 'touch');
        eraseAt(x, y);
        return;
      }

      if (e.pointerType === 'mouse' && !isPrimaryButtonDown(e)) return;

      // iOS: 동일 접촉 중복 down 무시 — 한 획이 둘로 쪼개지거나 이어지지 않게
      if (isDrawingRef.current && activePointerIdRef.current === e.pointerId) {
        if (capturePointerSessionRef.current) {
          capturePhase('dedupe:pointerdown');
        }
        return;
      }

      // 다른 pointer(멀티터치 등)만 이전 획 저장 후 새 획
      if (isDrawingRef.current) {
        finishStrokeAtLastPoint();
      }

      const pointer = photoPointerRef.current;
      if (e.pointerType === 'pen') {
        // 펜 끝은 사진을 고르지 않는다. 사진 바깥에서 쓰기 시작하면 고르기가 풀린다(AC-85i).
        tapStartRef.current = null;
        if (pointer?.selected) pointer.onSelect(null);
      } else if (pointer?.selected && toolRef.current !== 'eraser') {
        // 고른 사진을 푸는 누름은 획이 아니다(그 자리에 다른 사진이 있으면 그것을 고른다).
        const bounds = (e.target as Element).getBoundingClientRect();
        tapStartRef.current = null;
        pointer.onSelect(
          bounds.width && bounds.height
            ? pointer.hit(
                (e.clientX - bounds.left) / bounds.width,
                (e.clientY - bounds.top) / bounds.height
              )
            : null
        );
        return;
      } else {
        tapStartRef.current = {
          x: e.clientX,
          y: e.clientY,
          t: performance.now(),
          wasSelected: Boolean(pointer?.selected),
        };
      }
      if (!beginStroke(e)) return;
      onInputStartRef.current?.(e.pointerType as 'pen' | 'mouse' | 'touch');
      renderLiveStroke();
    },
    [
      isDrawablePointer,
      getNormalizedCoords,
      eraseAt,
      beginStroke,
      renderLiveStroke,
      finishStrokeAtLastPoint,
    ]
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      if (!isDrawablePointer(e)) return;
      if (e.buttons > 1) return;

      const { x, y } = getNormalizedCoords(e);

      if (toolRef.current === 'eraser') {
        if (!isPenContact(e)) return;
        eraseAt(x, y);
        return;
      }

      if (!isDrawingRef.current) return;
      if (activePointerIdRef.current !== e.pointerId) return;

      // 펜은 네이티브 pointermove에서 coalesced 수집 (iPad)
      if (e.pointerType === 'pen') return;

      if (!isPenContact(e)) return;

      appendFromEvent(e);
      renderLiveStroke();
    },
    [
      isDrawablePointer,
      getNormalizedCoords,
      eraseAt,
      appendFromEvent,
      renderLiveStroke,
    ]
  );

  const abortActiveStrokeRef = useRef(abortActiveStroke);
  abortActiveStrokeRef.current = abortActiveStroke;

  const handlePointerDownRef = useRef(handlePointerDown);
  handlePointerDownRef.current = handlePointerDown;

  const handlePointerMoveRef = useRef(handlePointerMove);
  handlePointerMoveRef.current = handlePointerMove;

  const eraseAtPointRef = useRef(eraseAt);
  eraseAtPointRef.current = eraseAt;

  const getNormalizedCoordsRef = useRef(getNormalizedCoords);
  getNormalizedCoordsRef.current = getNormalizedCoords;

  const appendFromEventRef = useRef(appendFromEvent);
  appendFromEventRef.current = appendFromEvent;

  const renderLiveStrokeRef = useRef(renderLiveStroke);
  renderLiveStrokeRef.current = renderLiveStroke;

  /** React 합성 이벤트 대신 네이티브 pointer 경로를 단일 진실원으로 사용한다. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const touchIds = touchIdsRef.current;

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'pen') lastPenAtRef.current = performance.now();
      if (e.pointerType === 'touch') {
        // 손가락이 둘 이상 닿으면 쓰던 획은 버리고(기록 없음) 스크롤·확대에 맡긴다(FDD §7.3).
        touchIds.add(e.pointerId);
        if (touchIds.size >= 2) {
          abortActiveStrokeRef.current();
          return;
        }
      }
      if (!isDrawablePointer(e)) return;
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      handlePointerDownRef.current(e);
    };

    const releaseTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touchIds.delete(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'pen') lastPenAtRef.current = performance.now();
      if (e.pointerType === 'touch') {
        if (touchIds.size >= 2 || !isDrawablePointer(e)) return;
        handlePointerMoveRef.current(e);
        return;
      }
      if (e.pointerType === 'mouse') {
        handlePointerMoveRef.current(e);
        return;
      }
      if (e.pointerType === 'pen') {
        if (toolRef.current === 'eraser') {
          if (!isPenContact(e)) return;
          const { x, y } = getNormalizedCoordsRef.current(e);
          eraseAtPointRef.current(x, y);
          return;
        }

        if (!isDrawingRef.current) return;
        if (activePointerIdRef.current !== e.pointerId) return;
        if (capturePointerSessionRef.current) {
          capturePointerEvent(e, 'native:pointermove');
        }
        appendFromEventRef.current(e);
        renderLiveStrokeRef.current();
        return;
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown, { capture: true });
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', releaseTouch, { capture: true });
    window.addEventListener('pointercancel', releaseTouch, { capture: true });
    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown, {
        capture: true,
      });
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', releaseTouch, { capture: true });
      window.removeEventListener('pointercancel', releaseTouch, {
        capture: true,
      });
      touchIds.clear();
    };
  }, [canvasRef, pageSize.width, pageSize.height, isDrawablePointer]);

  const handlePointerUp = useCallback(
    (e: PointerEvent) => {
      if (!isDrawablePointer(e)) return;
      if (toolRef.current === 'eraser') {
        eraseGestureRef.current.end();
        resetDrawingState();
        return;
      }
      if (!isDrawingRef.current) return;
      if (activePointerIdRef.current !== e.pointerId) return;

      finishStroke(e);
    },
    [isDrawablePointer, finishStroke, resetDrawingState]
  );

  const handlePointerUpRef = useRef(handlePointerUp);
  handlePointerUpRef.current = handlePointerUp;

  useEffect(() => {
    const onWindowPointerEnd = (e: PointerEvent) => {
      // 지우개 문지름은 캔버스 밖에서 떼도 기록 한 줄로 닫는다.
      if (eraseGestureRef.current.active() && e.pointerType !== 'touch') {
        eraseGestureRef.current.end();
        return;
      }
      if (!isDrawingRef.current) return;
      if (activePointerIdRef.current !== e.pointerId) return;
      if (toolRef.current === 'eraser') return;
      handlePointerUpRef.current(e);
    };

    window.addEventListener('pointerup', onWindowPointerEnd, { capture: true });
    window.addEventListener('pointercancel', onWindowPointerEnd, {
      capture: true,
    });
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd, {
        capture: true,
      });
      window.removeEventListener('pointercancel', onWindowPointerEnd, {
        capture: true,
      });
    };
  }, []);

  const handlePointerCancel = useCallback(
    (e: PointerEvent) => {
      if (!isDrawablePointer(e)) return;
      if (toolRef.current === 'eraser') eraseGestureRef.current.end();
      if (
        isDrawingRef.current &&
        activePointerIdRef.current === e.pointerId &&
        toolRef.current !== 'eraser'
      ) {
        if (capturePointerSessionRef.current) {
          capturePointerEvent(e, 'handler:pointercancel');
        }
        finishStroke(e);
        return;
      }

      releaseCapture(e.pointerId);
      if (activePointerIdRef.current === e.pointerId) {
        resetDrawingState();
      }
    },
    [isDrawablePointer, releaseCapture, finishStroke, resetDrawingState]
  );

  const handlePointerLeave = useCallback(
    (e: PointerEvent) => {
      if (!isDrawablePointer(e)) return;
      const canvas = canvasRef.current;
      if (!canvas?.hasPointerCapture(e.pointerId)) return;
      handlePointerUp(e);
    },
    [isDrawablePointer, canvasRef, handlePointerUp]
  );

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handlePointerLeave,
    abortActiveStroke,
  };
}
