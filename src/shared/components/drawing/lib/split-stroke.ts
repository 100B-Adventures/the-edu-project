import { createId } from '@/shared/lib/create-id';

import type { Point, Stroke } from '../types';
import { strokeLayoutHeight } from './render-strokes';

/** 지우개 지름 18px (AC-85p). */
export const ERASER_DIAMETER = 18;

type Px = { x: number; y: number; pressure: number };

const lerp = (a: Px, b: Px, t: number): Px => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  pressure: a.pressure + (b.pressure - a.pressure) * t,
});

/**
 * 선분 a→b 가 원(중심 c, 반지름 r) 안에 있는 구간 [t0, t1] (0~1). 겹치지 않으면 null.
 */
function segmentInsideCircle(
  a: Px,
  b: Px,
  cx: number,
  cy: number,
  r: number
): [number, number] | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - cx;
  const fy = a.y - cy;
  const qa = dx * dx + dy * dy;
  if (qa === 0) {
    return fx * fx + fy * fy <= r * r ? [0, 1] : null;
  }
  const qb = 2 * (fx * dx + fy * dy);
  const qc = fx * fx + fy * fy - r * r;
  const disc = qb * qb - 4 * qa * qc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t0 = Math.max(0, (-qb - root) / (2 * qa));
  const t1 = Math.min(1, (-qb + root) / (2 * qa));
  return t0 <= t1 ? [t0, t1] : null;
}

/** 조각이 점 하나(또는 거의 길이 0)면 버린다 — 지우고 남은 먼지가 점으로 남지 않게. */
const MIN_PIECE_LENGTH_PX = 1.5;

const pieceLength = (piece: Px[]) => {
  let length = 0;
  for (let i = 1; i < piece.length; i++) {
    length += Math.hypot(
      piece[i]!.x - piece[i - 1]!.x,
      piece[i]!.y - piece[i - 1]!.y
    );
  }
  return length;
};

/**
 * 획 하나를 지우개 원(중심 cx·cy, 반지름 radius; 모두 캔버스 px)으로 지나간 부분만 도려낸다.
 * 원이 닿지 않으면 null(획은 그대로). 닿으면 남은 조각들(새 id)을 돌려준다 — 빈 배열이면 통째로 지워진 것.
 * 점 사이가 성긴 획도 선분과 원의 교점에서 자르므로 문지른 지름만큼만 지워진다(AC-85p).
 *
 * @param layoutWidth 획 x(0~1)의 기준 px(현재 캔버스 너비)
 * @param canvasHeight 획에 layoutHeight 가 없을 때 y 의 기준 px
 */
export function splitStrokeByCircle(
  stroke: Stroke,
  cx: number,
  cy: number,
  radius: number,
  layoutWidth: number,
  canvasHeight: number
): Stroke[] | null {
  const points = stroke.points ?? [];
  if (points.length === 0) return null;
  const height = strokeLayoutHeight(stroke, layoutWidth, canvasHeight);
  const px: Px[] = points.map((p) => ({
    x: p.x * layoutWidth,
    y: p.y * height,
    pressure: p.pressure ?? 0.5,
  }));

  const toPoint = (p: Px): Point => ({
    x: p.x / layoutWidth,
    y: p.y / height,
    pressure: p.pressure,
  });

  if (px.length === 1) {
    const p = px[0]!;
    return Math.hypot(p.x - cx, p.y - cy) <= radius ? [] : null;
  }

  const pieces: Px[][] = [];
  let current: Px[] =
    Math.hypot(px[0]!.x - cx, px[0]!.y - cy) <= radius ? [] : [px[0]!];
  let touched = current.length === 0;

  for (let i = 0; i < px.length - 1; i++) {
    const a = px[i]!;
    const b = px[i + 1]!;
    const inside = segmentInsideCircle(a, b, cx, cy, radius);
    if (!inside) {
      current.push(b);
      continue;
    }
    touched = true;
    const [t0, t1] = inside;
    if (t0 > 0) {
      current.push(lerp(a, b, t0));
      pieces.push(current);
      current = [];
    } else if (current.length > 0) {
      // a 가 원 안인데 아직 조각이 열려 있으면 a 에서 닫는다.
      pieces.push(current);
      current = [];
    }
    if (t1 < 1) current = [lerp(a, b, t1), b];
  }
  if (current.length > 0) pieces.push(current);
  if (!touched) return null;

  return pieces
    .filter(
      (piece) => piece.length >= 2 && pieceLength(piece) >= MIN_PIECE_LENGTH_PX
    )
    .map((piece) => ({
      ...stroke,
      id: createId(),
      points: piece.map(toPoint),
    }));
}

/**
 * 지우개 원 하나를 모든 획에 대 본다. 바뀐 획이 없으면 null(순효과 0 — 기록 줄을 만들지 않는다).
 * 조각은 원래 획의 자리(그리는 순서)에 그대로 들어간다.
 */
export function eraseCircleFromStrokes(
  strokes: Stroke[],
  cx: number,
  cy: number,
  radius: number,
  layoutWidth: number,
  canvasHeight: number
): Stroke[] | null {
  let changed = false;
  const next: Stroke[] = [];
  for (const stroke of strokes) {
    const pieces = splitStrokeByCircle(
      stroke,
      cx,
      cy,
      radius,
      layoutWidth,
      canvasHeight
    );
    if (pieces === null) {
      next.push(stroke);
      continue;
    }
    changed = true;
    next.push(...pieces);
  }
  return changed ? next : null;
}
