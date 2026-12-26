import { getStroke } from 'perfect-freehand';

import type { Stroke } from '../types';
import { densifyLargeGaps } from './densify-stroke-points';
import { getStrokeRenderOptions } from './get-stroke-render-options';

function getSvgPathFromStroke(points: number[][]): string {
  if (points.length < 2) return '';
  const d = points.reduce<string[]>((acc, point, i, arr) => {
    const x0 = point[0] ?? 0;
    const y0 = point[1] ?? 0;
    const next = arr[(i + 1) % arr.length] ?? point;
    const x1 = next[0] ?? 0;
    const y1 = next[1] ?? 0;
    if (i === 0) acc.push(`M ${x0.toFixed(2)},${y0.toFixed(2)}`);
    else
      acc.push(
        `Q ${x0.toFixed(2)},${y0.toFixed(2)} ${((x0 + x1) / 2).toFixed(2)},${((y0 + y1) / 2).toFixed(2)}`
      );
    return acc;
  }, []);
  d.push('Z');
  return d.join(' ');
}

function fillStrokeDot(
  ctx: CanvasRenderingContext2D,
  pixelPoints: number[][],
  stroke: Stroke
) {
  const first = pixelPoints[0];
  if (!first) return;
  const radius =
    (stroke.tool === 'highlighter' ? stroke.size * 3 : stroke.size) / 2;
  ctx.beginPath();
  ctx.arc(first[0] ?? 0, first[1] ?? 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = stroke.color;
  ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.4 : 1;
  ctx.fill();
}

/**
 * 균등 배율(FDD §5.4, T-8): 획은 그린 때의 종이 폭(layoutWidth) 대비 지금 폭의 비율 k 로 가로·세로를 함께 키운다.
 * 사진 개체가 종이 폭 W 의 비율로 저장되므로 획도 같은 기준으로 움직여야 폭이 다른 화면에서 어긋나지 않는다.
 * layoutWidth 가 없는 옛 획은 k = 1 이라 지금과 같게 그려진다.
 */
export function strokeScale(stroke: Stroke, canvasWidth: number): number {
  return stroke.layoutWidth && stroke.layoutWidth > 0
    ? canvasWidth / stroke.layoutWidth
    : 1;
}

/** 획 y(0~1)의 기준 높이(px): layoutHeight × k, layoutHeight 가 없으면 지금 캔버스 높이. */
export function strokeLayoutHeight(
  stroke: Stroke,
  canvasWidth: number,
  canvasHeight: number
): number {
  return stroke.layoutHeight !== undefined
    ? stroke.layoutHeight * strokeScale(stroke, canvasWidth)
    : canvasHeight;
}

/**
 * 종이 폭 canvasWidth 에서 모든 획이 들어가는 높이(px). 좁은 폭에서 쓴 획은 strokeScale 만큼 세로로도 커지므로
 * layoutHeight 의 최댓값만 보면 저장 그림 아래가 잘린다. layoutHeight 있는 획이 하나도 없으면 0.
 */
export function strokesLayoutHeight(
  strokes: Stroke[],
  canvasWidth: number
): number {
  return strokes.reduce(
    (max, stroke) => Math.max(max, strokeLayoutHeight(stroke, canvasWidth, 0)),
    0
  );
}

/**
 * 종이 폭 canvasWidth 에서 실제로 그어진 가장 아래 점(px). 칸이 낮아져도 이 높이까지는 종이를 남긴다.
 * 빈 종이까지 늘리지 않으려고 layoutHeight 전체가 아니라 점을 본다. layoutHeight 없는 옛 획은 칸 높이를 따라가 잘리지 않는다.
 */
export function strokesBottom(strokes: Stroke[], canvasWidth: number): number {
  return strokes.reduce((max, stroke) => {
    const height = strokeLayoutHeight(stroke, canvasWidth, 0);
    const reach = (stroke.size ?? 0) * strokeScale(stroke, canvasWidth);
    return (stroke.points ?? []).reduce(
      (low, point) =>
        height > 0
          ? // 그린 때의 종이 끝은 넘기지 않는다(맨 아래에 그을 때마다 굵기만큼 늘지 않게)
            Math.max(low, Math.min(height, point.y * height + reach))
          : low,
      max
    );
  }, 0);
}

function getStrokeLayoutSize(
  stroke: Stroke,
  canvasWidth: number,
  canvasHeight: number
) {
  return {
    width: canvasWidth,
    height: strokeLayoutHeight(stroke, canvasWidth, canvasHeight),
  };
}

export function renderSingleStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  canvasWidth: number,
  canvasHeight: number
) {
  const layout = getStrokeLayoutSize(stroke, canvasWidth, canvasHeight);
  const sampled = densifyLargeGaps(stroke.points, layout.width, layout.height);
  const pixelPoints = sampled.map((p) => [
    p.x * layout.width,
    p.y * layout.height,
    p.pressure ?? 0.5,
  ]);

  if (pixelPoints.length === 0) return;

  const outlinePoints = getStroke(pixelPoints, getStrokeRenderOptions(stroke));

  const pathData = getSvgPathFromStroke(outlinePoints);
  if (!pathData) {
    fillStrokeDot(ctx, pixelPoints, stroke);
    return;
  }

  ctx.fillStyle = stroke.color;
  ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.4 : 1;
  ctx.fill(new Path2D(pathData));
}

export function strokesSignature(strokes: Stroke[]) {
  return strokes.map((s) => `${s.id}:${s.points?.length ?? 0}`).join('|');
}

export function renderStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  liveStrokeId?: string | null,
  layoutSize?: { width: number; height: number }
) {
  const { width, height } = layoutSize ?? ctx.canvas;
  ctx.clearRect(0, 0, width, height);

  for (const stroke of strokes) {
    if (!Array.isArray(stroke.points) || stroke.points.length === 0) continue;
    if (liveStrokeId && stroke.id === liveStrokeId) continue;
    renderSingleStroke(ctx, stroke, width, height);
  }

  if (liveStrokeId) {
    const live = strokes.find((s) => s.id === liveStrokeId);
    if (live && Array.isArray(live.points))
      renderSingleStroke(ctx, live, width, height);
  }

  ctx.globalAlpha = 1;
}
