import type { Point, Stroke } from '../types';

type Layout = { layoutWidth?: number; layoutHeight?: number };

const LEGACY_POINT_KEYS = ['pts', 'path', 'data', 'coords'] as const;

const toPoint = (raw: unknown, layout: Layout): Point | null => {
  let x: unknown;
  let y: unknown;
  let pressure: unknown;
  if (Array.isArray(raw)) [x, y, pressure] = raw;
  else if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    x = record.x;
    y = record.y;
    pressure = record.pressure ?? record.p;
  }
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  // 옛 형식이 픽셀 좌표면 저장된 캔버스 크기로 0~1 로 되돌린다. 크기를 모르면 그대로 둔다.
  const pixel = x > 1 || y > 1;
  const w = layout.layoutWidth;
  const h = layout.layoutHeight;
  const nx = pixel && w ? x / w : x;
  const ny = pixel && h ? y / h : y;
  return {
    x: nx,
    y: ny,
    ...(typeof pressure === 'number' ? { pressure } : {}),
  };
};

/**
 * 저장된 획을 그리기 전에 한 번 거른다. 점 배열이 없는 획은 옛 이름(pts·path·data·coords)에서 복원을 시도하고,
 * 그래도 없거나 비면 그 획만 건너뛴다(한 획 때문에 필기 전체·화면 전체가 죽지 않게).
 */
export function normalizeStrokes(
  input: unknown,
  layout: Layout = {}
): Stroke[] {
  if (!Array.isArray(input)) return [];
  const out: Stroke[] = [];
  input.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const stroke = raw as Record<string, unknown>;
    let source: unknown = stroke.points;
    if (!Array.isArray(source)) {
      const key = LEGACY_POINT_KEYS.find((name) => Array.isArray(stroke[name]));
      source = key ? stroke[key] : undefined;
    }
    if (!Array.isArray(source)) return;
    const points = source
      .map((item) => toPoint(item, layout))
      .filter((item): item is Point => item !== null);
    if (points.length === 0) return;
    out.push({
      ...(stroke as unknown as Stroke),
      id: typeof stroke.id === 'string' ? stroke.id : `legacy-${index}`,
      points,
    });
  });
  return out;
}
