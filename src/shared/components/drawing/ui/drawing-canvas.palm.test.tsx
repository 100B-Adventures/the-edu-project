import { fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DrawingCanvas } from './drawing-canvas';

vi.mock('perfect-freehand', () => ({ getStroke: () => [] }));

const PAGE = { width: 640, height: 440 };
const dot = (id: string, x: number, y: number) => ({
  id,
  pageNumber: 0,
  points: [{ x, y, pressure: 0.5 }],
  color: '#1a1a1a',
  size: 5,
  tool: 'pen' as const,
  layoutWidth: 640,
  layoutHeight: 440,
});

describe('펜으로 쓰는 중의 손바닥', () => {
  let now = 10_000;
  beforeEach(() => {
    now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    class TestPointerEvent extends MouseEvent {
      readonly pointerId: number;
      readonly pointerType: string;
      readonly pressure: number;
      readonly isPrimary: boolean;
      readonly width: number;
      readonly height: number;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? '';
        this.pressure = init.pressure ?? 0;
        this.isPrimary = init.isPrimary ?? false;
        this.width = init.width ?? 0;
        this.height = init.height ?? 0;
      }
    }
    vi.stubGlobal('PointerEvent', TestPointerEvent);
    vi.stubGlobal('Path2D', class Path2D {});
    const ctx = new Proxy({}, { get: () => vi.fn(), set: () => true });
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: function (this: HTMLCanvasElement) {
        return new Proxy(ctx, {
          get: (t, key) => (key === 'canvas' ? this : Reflect.get(t, key)),
        });
      },
    });
    for (const name of ['setPointerCapture', 'releasePointerCapture']) {
      Object.defineProperty(HTMLCanvasElement.prototype, name, {
        configurable: true,
        value: vi.fn(),
      });
    }
    Object.defineProperty(HTMLCanvasElement.prototype, 'hasPointerCapture', {
      configurable: true,
      value: vi.fn(() => true),
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const setup = (tool: 'pen' | 'eraser' = 'pen') => {
    const onStrokeAdd = vi.fn();
    const commit = vi.fn();
    const utils = render(
      <DrawingCanvas
        strokes={[dot('left', 0.25, 0.25), dot('right', 0.7, 0.75)]}
        tool={tool}
        fingerWrite
        color="#1a1a1a"
        size={5}
        pageSize={PAGE}
        onStrokeAdd={onStrokeAdd}
        onStrokeErase={vi.fn()}
        onStrokesCommit={commit}
      />
    );
    const canvas = utils.container.querySelector('canvas')!;
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      ...PAGE,
    } as DOMRect);
    return { canvas, onStrokeAdd, commit };
  };

  const pen = { pointerId: 1, pointerType: 'pen', isPrimary: true };
  const down = { pressure: 0.5, buttons: 1 };
  const touch = (pointerId: number, size = 10) => ({
    pointerId,
    pointerType: 'touch',
    isPrimary: pointerId === 11,
    width: size,
    height: size,
    pressure: 0.5,
    buttons: 1,
  });

  it.each([
    ['한 곳', [11]],
    ['두 곳', [11, 12]],
  ])('손바닥이 %s 닿았다 떨어져도 펜 획은 남는다', (_name, palms) => {
    const { canvas, onStrokeAdd } = setup();
    fireEvent.pointerDown(canvas, {
      ...pen,
      ...down,
      clientX: 64,
      clientY: 44,
    });
    // 펜을 0.5초 넘게 멈춰 둔 채 손바닥이 닿는 경우.
    now += 2_000;
    for (const id of palms) {
      fireEvent.pointerDown(canvas, {
        ...touch(id),
        clientX: 500,
        clientY: 400,
      });
      fireEvent.pointerMove(canvas, {
        ...touch(id),
        clientX: 520,
        clientY: 410,
      });
      fireEvent.pointerUp(canvas, {
        ...touch(id),
        clientX: 520,
        clientY: 410,
      });
    }
    fireEvent.pointerMove(canvas, {
      ...pen,
      ...down,
      clientX: 320,
      clientY: 220,
    });
    fireEvent.pointerUp(canvas, { ...pen, clientX: 320, clientY: 220 });

    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
    const last = onStrokeAdd.mock.calls[0]![0].points.at(-1);
    expect([last.x, last.y].map((v: number) => v.toFixed(1))).toEqual([
      '0.5',
      '0.5',
    ]);
  });

  it('펜 지우개로 지우는 중에 손바닥이 닿았다 떨어져도 계속 지운다', () => {
    const { canvas, commit } = setup('eraser');
    fireEvent.pointerDown(canvas, {
      ...pen,
      ...down,
      clientX: 160,
      clientY: 110,
    });
    now += 2_000;
    for (const id of [11, 12]) {
      fireEvent.pointerDown(canvas, {
        ...touch(id),
        clientX: 500,
        clientY: 100,
      });
      fireEvent.pointerUp(canvas, {
        ...touch(id),
        clientX: 500,
        clientY: 100,
      });
    }
    fireEvent.pointerMove(canvas, {
      ...pen,
      ...down,
      clientX: 448,
      clientY: 330,
    });
    fireEvent.pointerUp(canvas, { ...pen, clientX: 448, clientY: 330 });

    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]![0]).toEqual([]);
  });

  it('[거절] 펜을 뗀 뒤에는 손가락 둘이 닿으면 손가락 획을 버린다', () => {
    const { canvas, onStrokeAdd } = setup();
    fireEvent.pointerDown(canvas, {
      ...pen,
      ...down,
      clientX: 64,
      clientY: 44,
    });
    fireEvent.pointerUp(canvas, { ...pen, clientX: 64, clientY: 44 });
    onStrokeAdd.mockClear();
    now += 2_000;

    fireEvent.pointerDown(canvas, { ...touch(11), clientX: 100, clientY: 100 });
    fireEvent.pointerDown(canvas, { ...touch(12), clientX: 200, clientY: 200 });
    fireEvent.pointerUp(canvas, { ...touch(11), clientX: 100, clientY: 100 });
    fireEvent.pointerUp(canvas, { ...touch(12), clientX: 200, clientY: 200 });

    expect(onStrokeAdd).not.toHaveBeenCalled();
  });

  it('펜의 뗌을 놓쳐도 capture 가 풀리면 손가락으로 다시 쓸 수 있다', () => {
    const { canvas, onStrokeAdd } = setup();
    fireEvent.pointerDown(canvas, {
      ...pen,
      ...down,
      clientX: 64,
      clientY: 44,
    });
    fireEvent(
      canvas,
      new PointerEvent('lostpointercapture', { ...pen, bubbles: true })
    );
    now += 2_000;
    onStrokeAdd.mockClear();

    fireEvent.pointerDown(canvas, { ...touch(11), clientX: 100, clientY: 100 });
    fireEvent.pointerUp(canvas, { ...touch(11), clientX: 100, clientY: 100 });

    expect(onStrokeAdd).toHaveBeenCalled();
  });

  it('[거절] 손가락 둘일 때 첫 손가락의 capture 가 풀려도 남은 손가락이 지우지 않는다', () => {
    const { canvas, commit } = setup('eraser');
    now += 2_000;
    fireEvent.pointerDown(canvas, { ...touch(11), clientX: 500, clientY: 50 });
    fireEvent.pointerDown(canvas, { ...touch(12), clientX: 160, clientY: 110 });
    fireEvent(
      canvas,
      new PointerEvent('lostpointercapture', { ...touch(11), bubbles: true })
    );
    fireEvent.pointerMove(canvas, { ...touch(12), clientX: 161, clientY: 111 });

    expect(commit).not.toHaveBeenCalled();
    fireEvent.pointerUp(canvas, { ...touch(11), clientX: 500, clientY: 50 });
    fireEvent.pointerUp(canvas, { ...touch(12), clientX: 161, clientY: 111 });
  });
});
