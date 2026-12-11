import { describe, expect, it } from 'vitest';

import { normalizeStrokes } from './normalize-strokes';

const ok = {
  id: 'a',
  pageNumber: 0,
  color: '#111',
  size: 2,
  tool: 'pen',
  points: [
    { x: 0.1, y: 0.2 },
    { x: 0.2, y: 0.3 },
  ],
};

describe('T-STK 저장된 획을 그리기 전에 거른다 (QA 9133: undefined.length)', () => {
  it('T-STK-1 정상 획은 그대로 둔다', () => {
    expect(normalizeStrokes([ok])).toHaveLength(1);
  });
  it('T-STK-2 점 배열이 없거나 비거나 배열이 아닌 획은 그 획만 건너뛴다', () => {
    const list = normalizeStrokes([
      { ...ok, id: 'x', points: undefined },
      { ...ok, id: 'y', points: [] },
      { ...ok, id: 'z', points: 'abc' },
      null,
      ok,
    ]);
    expect(list.map((s) => s.id)).toEqual(['a']);
  });
  it('T-STK-3 배열이 아닌 입력은 빈 목록이다', () => {
    expect(normalizeStrokes(undefined)).toEqual([]);
    expect(normalizeStrokes({ strokes: [] })).toEqual([]);
  });
  it('T-STK-4 옛 이름(pts)과 [x,y] 쌍, 픽셀 좌표(800x600)는 0~1 로 되돌려 필기를 살린다', () => {
    const [stroke] = normalizeStrokes(
      [
        {
          id: 'old',
          pts: [
            [400, 300],
            [800, 600],
          ],
          color: '#000',
          size: 2,
          tool: 'pen',
          pageNumber: 0,
        },
      ],
      { layoutWidth: 800, layoutHeight: 600 }
    );
    expect(stroke?.points).toEqual([
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ]);
  });
});
