import { describe, expect, it } from 'vitest';

import type { Stroke } from '../types';
import { strokesBottom } from './render-strokes';

const stroke: Stroke = {
  id: 'a',
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.2 },
    { x: 0.2, y: 0.9 },
  ],
  color: '#1a1a1a',
  size: 4,
  tool: 'pen',
  layoutWidth: 500,
  layoutHeight: 800,
};

describe('획이 닿는 가장 아래', () => {
  it('지금 폭 비율로 키운 점 위치에 굵기를 더한다', () => {
    expect(strokesBottom([stroke], 500)).toBeCloseTo(724);
    expect(strokesBottom([stroke], 250)).toBeCloseTo(362);
  });

  it('맨 아래 끝에 그어도 그린 때의 종이보다 늘지 않는다', () => {
    const edge = { ...stroke, points: [{ x: 0.1, y: 1 }] };
    expect(strokesBottom([edge], 500)).toBe(800);
  });

  it('layoutHeight 없는 옛 획은 칸 높이를 따라가므로 늘리지 않는다', () => {
    expect(strokesBottom([{ ...stroke, layoutHeight: undefined }], 500)).toBe(
      0
    );
  });
});
