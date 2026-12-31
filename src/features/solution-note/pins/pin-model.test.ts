import { describe, expect, it } from 'vitest';

import { numberPins, shownPins, spreadPins } from './pin-model';

const pin = (
  id: number,
  x: number,
  authorKind: 'TEACHER' | 'AI' = 'TEACHER'
) => ({
  id,
  versionNo: 1,
  x,
  y: 0.5,
  body: '글',
  status: 'OPEN' as const,
  authorKind,
  createdAt: '2026-12-30T10:00:00',
});

describe('풀이 핀 자리와 번호', () => {
  it('K5 같은 자리의 핀은 44px 씩 옆으로 비키고 저장 좌표는 그대로다', () => {
    const pins = [pin(1, 0.5), pin(2, 0.5), pin(3, 0.5)];
    const placed = spreadPins(pins, { width: 400, height: 300 });
    expect(placed.map((entry) => entry.x * 400)).toEqual([200, 244, 288]);
    expect(pins.map((entry) => entry.x)).toEqual([0.5, 0.5, 0.5]);
  });

  it('K5 오른쪽 끝에서는 왼쪽으로 비킨다', () => {
    const placed = spreadPins([pin(1, 0.98), pin(2, 0.98)], {
      width: 400,
      height: 300,
    });
    expect(placed[1]!.x).toBeLessThan(placed[0]!.x);
  });

  it('K6·K7 번호는 선생님 핀에만 단 순서대로, AI 는 번호가 없다', () => {
    const pins = shownPins([pin(5, 0.1), pin(3, 0.2, 'AI'), pin(2, 0.3)]);
    expect([...numberPins(pins)]).toEqual([
      [2, 1],
      [5, 2],
    ]);
  });

  it('앞 핀이 거둬져 안 왔어도 서버가 준 번호를 쓴다', () => {
    const pins = shownPins([{ ...pin(2, 0.3), number: 2 }]);
    expect([...numberPins(pins)]).toEqual([[2, 2]]);
  });
});
