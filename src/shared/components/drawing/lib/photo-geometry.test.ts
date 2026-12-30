import { describe, expect, it } from 'vitest';

import {
  MAX_PHOTOS,
  attachBox,
  clampBox,
  hitPhoto,
  moveBox,
  photoRect,
  resizeBox,
} from './photo-geometry';

const paper = { w: 800, h: 1200 };
const photo = (
  id: string,
  box: { x: number; y: number; w: number },
  ar = 0.75
) => ({
  id,
  mediaId: id,
  ar,
  ...box,
});

describe('TC-320-03 사진 붙이기 자리·크기(AC-85h)', () => {
  it('폭은 종이의 60%이고 보이는 영역의 가운데에 붙는다', () => {
    const box = attachBox({
      ar: 0.75,
      naturalWidth: 4000,
      paper,
      visible: { top: 0, bottom: 1200 },
      existing: [],
    });
    expect(box.w).toBeCloseTo(0.6);
    const rect = photoRect({ ...box, ar: 0.75 }, paper);
    expect(rect.y + rect.h / 2).toBeCloseTo(600, 0);
  });

  it('원본이 종이 폭의 60% 보다 작으면 키우지 않는다(그래도 80px 미만은 안 된다)', () => {
    const box = attachBox({
      ar: 1,
      naturalWidth: 200,
      paper,
      visible: { top: 0, bottom: 1200 },
      existing: [],
    });
    expect(box.w * paper.w).toBeCloseTo(200);
    const tiny = attachBox({
      ar: 1,
      naturalWidth: 20,
      paper,
      visible: { top: 0, bottom: 1200 },
      existing: [],
    });
    expect(tiny.w * paper.w).toBeGreaterThanOrEqual(80);
  });

  it('같은 자리에 또 붙이면 아래로 24px 비켜 붙는다', () => {
    const args = {
      ar: 0.75,
      naturalWidth: 4000,
      paper,
      visible: { top: 0, bottom: 1200 },
    };
    const first = attachBox({ ...args, existing: [] });
    const second = attachBox({
      ...args,
      existing: [photo('a', first)],
    });
    expect((second.y - first.y) * paper.w).toBeCloseTo(24);
  });

  it('세 번째 사진도 첫 사진 위에 그대로 포개지지 않는다', () => {
    const args = {
      ar: 0.75,
      naturalWidth: 4000,
      paper,
      visible: { top: 0, bottom: 1200 },
    };
    const first = attachBox({ ...args, existing: [] });
    const second = attachBox({ ...args, existing: [photo('a', first)] });
    const third = attachBox({
      ...args,
      existing: [photo('a', first), photo('b', second)],
    });
    expect((third.y - first.y) * paper.w).toBeCloseTo(48);
  });

  it('한 쪽 상한은 10장이다', () => {
    expect(MAX_PHOTOS).toBe(10);
  });
});

describe('TC-320-04 옮기기와 키보드(AC-85j)', () => {
  it('끌면 그만큼 옮겨지고 종이 밖으로 나가지 않는다', () => {
    const start = { x: 0.1, y: 0.1, w: 0.4 };
    const moved = moveBox(start, 0.75, 80, 120, paper);
    expect(moved.x).toBeCloseTo(0.2);
    expect(moved.y).toBeCloseTo(0.25);
    const out = moveBox(start, 0.75, 5000, 5000, paper);
    expect(out.x + out.w).toBeLessThanOrEqual(1 + 1e-9);
    expect(out.y + out.w * 0.75).toBeLessThanOrEqual(paper.h / paper.w + 1e-9);
    const left = moveBox(start, 0.75, -5000, -5000, paper);
    expect(left.x).toBe(0);
    expect(left.y).toBe(0);
  });
});

describe('TC-320-05 크기 조절(AC-85k)', () => {
  const start = { x: 0.3, y: 0.3, w: 0.4 };

  it('모서리 손잡이를 끌면 반대쪽 모서리가 고정되고 비율이 유지된다', () => {
    const next = resizeBox(start, 0.75, 'se', 80, 0, paper);
    expect(next.x).toBeCloseTo(start.x);
    expect(next.y).toBeCloseTo(start.y);
    expect(next.w).toBeCloseTo(0.5);
    const nw = resizeBox(start, 0.75, 'nw', -80, 0, paper);
    expect(nw.x + nw.w).toBeCloseTo(start.x + start.w);
  });

  it('80px 보다 작게 줄지 않고 종이 폭보다 크게 늘지 않는다', () => {
    const small = resizeBox(start, 0.75, 'se', -5000, 0, paper);
    expect(small.w * paper.w).toBeCloseTo(80);
    const big = resizeBox(start, 0.75, 'se', 5000, 0, paper);
    expect(big.w).toBeCloseTo(1);
    expect(clampBox({ x: 0, y: 0, w: 5 }, 0.75, paper).w).toBeLessThanOrEqual(
      1
    );
  });
});

describe('TC-320-06 겹침 순서와 누름(AC-85i)', () => {
  it('겹친 자리에서는 목록 끝(맨 위) 사진이 잡힌다', () => {
    const a = photo('a', { x: 0.1, y: 0.1, w: 0.5 });
    const b = photo('b', { x: 0.2, y: 0.15, w: 0.5 });
    expect(hitPhoto([a, b], 300, 150, paper)).toBe('b');
    expect(hitPhoto([b, a], 300, 150, paper)).toBe('a');
  });

  it('사진 밖을 누르면 아무것도 잡히지 않는다', () => {
    const a = photo('a', { x: 0.1, y: 0.1, w: 0.3 });
    expect(hitPhoto([a], 700, 1100, paper)).toBeNull();
  });
});
