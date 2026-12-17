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

function getStrokeLayoutSize(
  stroke: Stroke,
  canvasWidth: number,
  canvasHeight: number
) {
  return {
    width: canvasWidth,
    height: stroke.layoutHeight ?? canvasHeight,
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
