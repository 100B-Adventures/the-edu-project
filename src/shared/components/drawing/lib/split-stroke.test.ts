import { describe, expect, it } from 'vitest';

import type { Stroke } from '../types';
import {
  ERASER_DIAMETER,
  eraseCircleFromStrokes,
  splitStrokeByCircle,
} from './split-stroke';

const W = 600;
const H = 400;
const R = ERASER_DIAMETER / 2;

/** 가로 획: x 0.1~0.9, y 0.5. 점이 성기다(두 점뿐). */
const sparse = (id = 'a'): Stroke => ({
  id,
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.5, pressure: 0.5 },
    { x: 0.9, y: 0.5, pressure: 0.5 },
  ],
  color: '#1d1f23',
  size: 4,
  tool: 'pen',
  layoutWidth: W,
  layoutHeight: H,
});

describe('TC-320-U3 split-stroke: 지우개가 지나간 부분만 도려낸다', () => {
  it('[정상] 성긴 가로 획의 가운데를 지우면 양쪽 조각 둘이 남고 지름 18px 만큼만 비어 있다', () => {
    const pieces = splitStrokeByCircle(sparse(), 300, 200, R, W, H);
    expect(pieces).not.toBeNull();
    expect(pieces).toHaveLength(2);
    const [left, right] = pieces!;
    const leftEnd = left!.points.at(-1)!;
    const rightStart = right!.points[0]!;
    expect(leftEnd.x * W).toBeCloseTo(300 - R, 1);
    expect(rightStart.x * W).toBeCloseTo(300 + R, 1);
    // 나머지 모양은 그대로: 왼쪽 조각은 원래 시작점에서 시작한다
    expect(left!.points[0]!.x).toBeCloseTo(0.1, 5);
    expect(right!.points.at(-1)!.x).toBeCloseTo(0.9, 5);
    // 조각은 새 획 id 를 갖고 색·굵기는 이어받는다
    expect(left!.id).not.toBe('a');
    expect(left!.color).toBe('#1d1f23');
    expect(left!.size).toBe(4);
  });

  it('[거절] 원이 닿지 않으면 null(획은 그대로, 기록 줄을 만들지 않는다)', () => {
    expect(splitStrokeByCircle(sparse(), 300, 300, R, W, H)).toBeNull();
    expect(eraseCircleFromStrokes([sparse()], 300, 300, R, W, H)).toBeNull();
  });

  it('[경계] 획의 끝을 지우면 조각 하나만 남고, 통째로 덮으면 빈 배열이다', () => {
    const end = splitStrokeByCircle(sparse(), 60, 200, R, W, H)!;
    expect(end).toHaveLength(1);
    const short: Stroke = {
      ...sparse('s'),
      points: [
        { x: 0.5, y: 0.5 },
        { x: 0.5 + 6 / W, y: 0.5 },
      ],
    };
    expect(splitStrokeByCircle(short, 300, 200, R, W, H)).toEqual([]);
  });

  it('[경계] 점 하나짜리 획은 원 안이면 사라지고 밖이면 그대로다', () => {
    const dot: Stroke = { ...sparse('d'), points: [{ x: 0.5, y: 0.5 }] };
    expect(splitStrokeByCircle(dot, 300, 200, R, W, H)).toEqual([]);
    expect(splitStrokeByCircle(dot, 100, 100, R, W, H)).toBeNull();
  });

  it('[정상] 여러 획 중 닿은 획만 바뀌고 나머지는 같은 객체이며 그리는 순서가 유지된다', () => {
    const a = sparse('a');
    const b: Stroke = {
      ...sparse('b'),
      points: [
        { x: 0.1, y: 0.9 },
        { x: 0.9, y: 0.9 },
      ],
    };
    const next = eraseCircleFromStrokes([a, b], 300, 200, R, W, H)!;
    expect(next).toHaveLength(3);
    expect(next[2]).toBe(b);
    expect(next.slice(0, 2).every((s) => s.id !== 'a')).toBe(true);
  });
});
