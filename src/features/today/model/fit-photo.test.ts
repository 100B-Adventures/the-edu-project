import { describe, expect, it } from 'vitest';

import { PIN_REACH, type PhotoPoint, fitPhoto } from './fit-photo';

const box = { width: 738, height: 300 };
const note = { width: 738, height: 1042 };

/** 핀 표식 전체가 보이는 창 안에 있는가. */
const visible = (
  frame: ReturnType<typeof fitPhoto>,
  pin: PhotoPoint,
  view = box
) => {
  const x = frame.left + pin.x * frame.width;
  const y = frame.top + pin.y * frame.height;
  return (
    x - PIN_REACH.left >= -0.01 &&
    y - PIN_REACH.top >= -0.01 &&
    x + PIN_REACH.right <= view.width + 0.01 &&
    y + PIN_REACH.bottom <= view.height + 0.01
  );
};

describe('fitPhoto (today 첫 할 일 노트 그림 자르기)', () => {
  it('T-FIT-1 핀이 위쪽이면 위를 맞춘 채 폭을 채운다', () => {
    const frame = fitPhoto(box, note, [{ x: 0.2, y: 0.1 }]);
    expect(frame).toEqual({ width: 738, height: 1042, left: 0, top: 0 });
  });

  it('T-FIT-2 핀이 잘린 아래쪽에 있으면 핀이 보이게 자르는 위치를 옮긴다', () => {
    const pin = { x: 0.5, y: 0.7 };
    const frame = fitPhoto(box, note, [pin]);
    expect(frame.width).toBe(738);
    expect(frame.top).toBeLessThan(0);
    expect(visible(frame, pin)).toBe(true);
  });

  it('T-FIT-3 핀이 위아래로 멀면 둘 다 들어오게 줄이고 같은 자리를 가리킨다', () => {
    const pins = [
      { x: 0.3, y: 0.05 },
      { x: 0.6, y: 0.95 },
    ];
    const frame = fitPhoto(box, note, pins);
    expect(frame.height).toBeLessThan(note.height);
    expect(frame.width / frame.height).toBeCloseTo(note.width / note.height);
    pins.forEach((pin) => expect(visible(frame, pin)).toBe(true));
  });

  it('T-FIT-4 가로로 긴 문제 그림은 좌우를 자르지 않고 세로 가운데에 둔다(390)', () => {
    const view = { width: 324, height: 220 };
    const frame = fitPhoto(view, { width: 2000, height: 600 }, []);
    expect(frame.width).toBe(324);
    expect(frame.left).toBe(0);
    expect(frame.top).toBeCloseTo((220 - frame.height) / 2);
  });

  it('T-FIT-5 핀이 없는 세로 노트는 폭을 채우고 위 기준으로 자른다', () => {
    const frame = fitPhoto(box, { width: 1476, height: 2084 }, []);
    expect(frame).toEqual({ width: 738, height: 1042, left: 0, top: 0 });
  });

  it('T-FIT-6 좌우 끝·맨 위의 핀도 표식 전체가 창 안에 있다', () => {
    const view = { width: 324, height: 220 };
    const pins = [
      { x: 0.01, y: 0.3 },
      { x: 0.99, y: 0.4 },
    ];
    const frame = fitPhoto(view, { width: 1000, height: 1400 }, pins);
    pins.forEach((pin) => expect(visible(frame, pin, view)).toBe(true));
    // 맨 위 핀은 창을 위로 열어(빈 바탕) 표식 윗부분을 살린다
    const top = { x: 0.5, y: 0 };
    expect(visible(fitPhoto(box, note, [top]), top)).toBe(true);
  });
});
