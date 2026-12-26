import { useCallback, useRef } from 'react';

import { eraseCircleFromStrokes } from '../lib/split-stroke';
import type { PageSize, Stroke } from '../types';

/** 지우개 반지름 = 지름 18px 의 절반(AC-85p). */
export const ERASER_RADIUS_PX = 9;
/** 지우는 점 사이 간격 상한(px). 반지름보다 작아야 빈틈 없이 지워진다. */
const SAMPLE_STEP_PX = 4;

type Options = {
  /** 지금 화면에 보이는 획 목록(문지르는 동안 먼저 바뀌는 쪽). */
  getStrokes: () => Stroke[];
  /** 문지른 결과를 화면(캔버스)에만 먼저 반영한다. */
  paintLocal: (next: Stroke[]) => void;
  pageSize: PageSize;
  /** 누름~뗌이 끝나 순효과가 있을 때 한 번(한 기록 줄). 순효과가 0이면 부르지 않는다. */
  onCommit: (next: Stroke[]) => void;
};

/**
 * 지우개 한 번 문지름 = 제스처 트랜잭션(FDD §6.1). 움직일 때마다 지나간 자리의 획만 도려내 화면에 먼저 보이고,
 * 뗄 때 시작 때 목록과 다르면 기록 한 줄로 닫는다. 아무 획도 안 닿았으면 기록을 만들지 않는다.
 */
export function useEraseGesture({
  getStrokes,
  paintLocal,
  pageSize,
  onCommit,
}: Options) {
  const startRef = useRef<Stroke[] | null>(null);
  /** 직전 문지름 위치(canvas px)와 그때 종이 크기. 포인터가 크게 건너뛰어도 그 사이 선분을 모두 지우려고 둔다. */
  const lastRef = useRef<{ x: number; y: number; w: number; h: number } | null>(
    null
  );
  const optionsRef = useRef({ getStrokes, paintLocal, pageSize, onCommit });
  optionsRef.current = { getStrokes, paintLocal, pageSize, onCommit };

  const begin = useCallback(() => {
    startRef.current = optionsRef.current.getStrokes();
    lastRef.current = null;
  }, []);

  /** x·y 는 캔버스 안 0~1 좌표. 지난 위치에서 여기까지 4px 간격으로 지운다. */
  const rub = useCallback((x: number, y: number) => {
    if (!startRef.current) return;
    const {
      getStrokes: get,
      paintLocal: paint,
      pageSize: size,
    } = optionsRef.current;
    const cx = x * size.width;
    const cy = y * size.height;
    const prev = lastRef.current;
    // 크기가 바뀌었으면 직전 위치는 옛 캔버스의 px 다. 새 좌표와 잇지 않는다.
    const last = prev?.w === size.width && prev.h === size.height ? prev : null;
    lastRef.current = { x: cx, y: cy, w: size.width, h: size.height };
    const distance = last ? Math.hypot(cx - last.x, cy - last.y) : 0;
    const steps = Math.max(1, Math.ceil(distance / SAMPLE_STEP_PX));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = last ? last.x + (cx - last.x) * t : cx;
      const py = last ? last.y + (cy - last.y) * t : cy;
      const next = eraseCircleFromStrokes(
        get(),
        px,
        py,
        ERASER_RADIUS_PX,
        size.width,
        size.height
      );
      if (next) paint(next);
    }
  }, []);

  const end = useCallback(() => {
    const start = startRef.current;
    startRef.current = null;
    lastRef.current = null;
    if (!start) return;
    const final = optionsRef.current.getStrokes();
    const changed =
      final.length !== start.length ||
      final.some((stroke, i) => stroke !== start[i]);
    if (changed) optionsRef.current.onCommit(final);
  }, []);

  /** 다음 문지름을 직전 위치와 잇지 않는다(둘째 손가락이 닿은 뒤). */
  const cut = useCallback(() => {
    lastRef.current = null;
  }, []);

  return { begin, rub, end, cut, active: () => startRef.current !== null };
}
