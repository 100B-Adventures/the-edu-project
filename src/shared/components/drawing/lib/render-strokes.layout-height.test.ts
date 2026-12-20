import { describe, expect, it } from 'vitest';

import type { Stroke } from '../types';
import { strokeLayoutHeight } from './render-strokes';

const base: Stroke = {
  id: 's1',
  pageNumber: 0,
  points: [{ x: 0.5, y: 0.5 }],
  color: '#000',
  size: 2,
  tool: 'pen',
};

describe('TC-NW-PAD-1 종이 높이가 바뀌어도 이미 쓴 획의 세로 위치(디자인 QA 12-21)', () => {
  it('[정상] layoutHeight 가 있는 획은 지금 종이 높이(640 → 800)가 달라도 같은 기준 높이를 쓴다', () => {
    const stroke = { ...base, layoutWidth: 760, layoutHeight: 640 };
    expect(strokeLayoutHeight(stroke, 760, 640)).toBe(640);
    expect(strokeLayoutHeight(stroke, 760, 800)).toBe(640);
  });

  it('[정상] 폭이 달라지면 가로·세로가 같은 비율로만 변한다(높이 값은 무관)', () => {
    const stroke = { ...base, layoutWidth: 760, layoutHeight: 640 };
    expect(strokeLayoutHeight(stroke, 380, 900)).toBe(320);
  });

  it('[경계] layoutHeight 가 없는 옛 획만 지금 캔버스 높이를 따른다(이 편집기가 쓴 획은 항상 layoutHeight 를 가진다)', () => {
    expect(strokeLayoutHeight(base, 760, 800)).toBe(800);
  });
});
