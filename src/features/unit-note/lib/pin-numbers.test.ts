import { describe, expect, it } from 'vitest';

import { pinCounts, pinNumbers } from './pin-numbers';

const pins = [
  { id: 5, authorKind: 'TEACHER' },
  { id: 2, authorKind: 'AI' },
  { id: 3, authorKind: 'TEACHER' },
  { id: 9, authorKind: 'STUDENT' },
];

describe('핀 번호', () => {
  it('T-PINNO-1 선생님 핀만 단 순서대로 번호를 받고 AI·학생 핀은 번호가 없다', () => {
    const numbers = pinNumbers(pins);
    expect([...numbers.entries()]).toEqual([
      [3, 1],
      [5, 2],
    ]);
    expect(numbers.has(2)).toBe(false);
    expect(numbers.has(9)).toBe(false);
  });

  it('T-PINNO-2 AI 핀이 0 이면 AI 개수는 0 으로 나와 머리 칩에서 숨길 수 있다', () => {
    expect(pinCounts(pins.filter((p) => p.authorKind !== 'AI'))).toEqual({
      teacher: 2,
      ai: 0,
    });
  });
});
