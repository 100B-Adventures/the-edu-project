import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DrawingCanvas } from './drawing-canvas';

// 외곽선을 비우면 획을 점(arc)으로 그려서, 어느 좌표에 그렸는지 바로 읽힌다.
vi.mock('perfect-freehand', () => ({
  default: () => [],
  getStroke: () => [],
}));

const ctx = {
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  quadraticCurveTo: vi.fn(),
  stroke: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  clearRect: vi.fn(),
  drawImage: vi.fn(),
  globalAlpha: 1,
  fillStyle: '',
};

const dot = (id: string, x: number, y: number) => ({
  id,
  pageNumber: 0,
  points: [{ x, y, pressure: 0.5 }],
  color: '#1a1a1a',
  size: 5,
  tool: 'pen' as const,
});

const START = { width: 640, height: 440 };

describe('필기 캔버스 크기 변경', () => {
  beforeEach(() => {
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
    // canvas 는 실제 요소를 돌려줘야 새 크기 좌표로 그렸는지 보인다.
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: function (this: HTMLCanvasElement) {
        return { ...ctx, canvas: this };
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
    vi.clearAllMocks();
  });

  const setup = (
    strokes: ReturnType<typeof dot>[],
    tool: 'pen' | 'eraser' = 'pen',
    fingerWrite = false,
    onStrokesCommit?: (next: { id: string }[]) => void
  ) => {
    const onStrokeAdd = vi.fn();
    const onStrokeErase = vi.fn();
    const view = (pageSize: { width: number; height: number }) => (
      <DrawingCanvas
        strokes={strokes}
        tool={tool}
        fingerWrite={fingerWrite}
        color="#1a1a1a"
        size={5}
        pageSize={pageSize}
        onStrokeAdd={onStrokeAdd}
        onStrokeErase={onStrokeErase}
        onStrokesCommit={onStrokesCommit}
      />
    );
    const utils = render(view(START));
    const canvas = utils.container.querySelector('canvas')!;
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      ...START,
    } as DOMRect);
    const resize = (next: typeof START) => {
      ctx.arc.mockClear();
      utils.rerender(view(next));
    };
    const drawnAt = () => ctx.arc.mock.calls.map(([x, y]) => [x, y]);
    return { canvas, resize, drawnAt, onStrokeAdd, onStrokeErase };
  };

  it.each([
    ['넓어질 때', { width: 800, height: 440 }, [400, 220]],
    ['높아질 때', { width: 640, height: 520 }, [320, 260]],
  ])(
    '전체화면·나눔 끌기로 %s 이미 쓴 필기를 새 크기 좌표로 다시 그린다',
    (_, next, at) => {
      const { resize, drawnAt } = setup([dot('s1', 0.5, 0.5)]);

      resize(next);

      expect(drawnAt()).toContainEqual(at);
    }
  );

  it('지우는 중에 크기가 바뀌어도 지운 획은 다시 그리지 않는다', () => {
    const { canvas, resize, drawnAt, onStrokeErase } = setup(
      [dot('s1', 0.25, 0.25), dot('s2', 0.75, 0.75)],
      'eraser'
    );
    const at = { pointerId: 1, pointerType: 'mouse', buttons: 1 };
    fireEvent.pointerDown(canvas, { ...at, clientX: 160, clientY: 110 });
    expect(onStrokeErase).toHaveBeenCalled();

    resize({ width: 800, height: 440 });

    expect(drawnAt()).toContainEqual([600, 330]);
    expect(drawnAt()).not.toContainEqual([200, 110]);
  });

  it('쓰는 중에 돌려도 획은 시작할 때의 종이 크기로 저장한다', () => {
    const { canvas, resize, onStrokeAdd } = setup([]);
    const at = { pointerId: 1, pointerType: 'pen', pressure: 0.5 };
    fireEvent.pointerDown(canvas, {
      ...at,
      buttons: 1,
      clientX: 64,
      clientY: 44,
    });

    resize({ width: 440, height: 640 });
    fireEvent.pointerUp(canvas, { ...at, clientX: 320, clientY: 220 });

    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
    const stroke = onStrokeAdd.mock.calls[0]![0];
    expect([stroke.layoutWidth, stroke.layoutHeight]).toEqual([640, 440]);
    expect(stroke.points.at(-1)).toMatchObject({ x: 0.5, y: 0.5 });
  });

  it('돌려서 캔버스 자리가 바뀐 뒤에 그은 점도 손가락 밑에 남는다', () => {
    const { canvas, resize, onStrokeAdd } = setup([]);
    const at = { pointerId: 1, pointerType: 'pen', pressure: 0.5 };
    fireEvent.pointerDown(canvas, {
      ...at,
      buttons: 1,
      clientX: 64,
      clientY: 44,
    });

    vi.mocked(canvas.getBoundingClientRect).mockReturnValue({
      left: 100,
      top: 50,
      width: 440,
      height: 640,
    } as DOMRect);
    resize({ width: 440, height: 640 });
    // 440 폭에서 640x440 종이는 302.5px 높이로 보인다. 그 한가운데를 뗀다.
    fireEvent.pointerUp(canvas, { ...at, clientX: 320, clientY: 201.25 });

    const last = onStrokeAdd.mock.calls[0]![0].points.at(-1);
    expect(last.x).toBeCloseTo(0.5, 2);
    expect(last.y).toBeCloseTo(0.5, 2);
  });

  it('지우는 중에 크기가 바뀌면 옛 좌표에서 새 좌표까지 이어 지우지 않는다', () => {
    const commit = vi.fn();
    // 옛 문지름 자리(160,110)와 새 자리(600,330) 사이 한가운데에 점 하나.
    const { canvas, resize } = setup(
      [dot('s1', 0.25, 0.25), dot('mid', 0.475, 0.5)],
      'eraser',
      false,
      commit
    );
    const at = { pointerId: 1, pointerType: 'mouse', buttons: 1 };
    fireEvent.pointerDown(canvas, { ...at, clientX: 160, clientY: 110 });

    vi.mocked(canvas.getBoundingClientRect).mockReturnValue({
      left: 0,
      top: 0,
      width: 800,
      height: 440,
    } as DOMRect);
    resize({ width: 800, height: 440 });
    fireEvent.pointerMove(canvas, { ...at, clientX: 600, clientY: 330 });
    fireEvent.pointerUp(canvas, { ...at, clientX: 600, clientY: 330 });

    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]![0].map((s: { id: string }) => s.id)).toEqual([
      'mid',
    ]);
  });

  it('누르고 바로 떼는 짧은 획은 돌려도 시작할 때 크기로 길이를 보정한다', () => {
    const { canvas, resize, onStrokeAdd } = setup([]);
    const at = { pointerId: 1, pointerType: 'pen', pressure: 0.5 };
    const spot = { clientX: 64, clientY: 44 };
    fireEvent.pointerDown(canvas, { ...at, ...spot, buttons: 1 });

    resize({ width: 440, height: 640 });
    fireEvent.pointerUp(canvas, { ...at, ...spot });

    const [first, second] = onStrokeAdd.mock.calls[0]![0].points;
    // 펜 굵기 5 -> 최소 10px 의 0.15 만큼, 시작할 때의 640x440 기준.
    expect(second.x - first.x).toBeCloseTo((10 / 640) * 0.15, 5);
    expect(second.y - first.y).toBeCloseTo((10 / 440) * 0.15, 5);
  });

  it('손가락으로 쓰는 중에 크기가 바뀌어도 둘째 손가락이 닿으면 첫 획을 버린다', () => {
    const { canvas, resize, onStrokeAdd } = setup([], 'pen', true);
    const touch = { pointerType: 'touch', pressure: 0.5, buttons: 1 };
    fireEvent.pointerDown(canvas, {
      ...touch,
      pointerId: 1,
      clientX: 64,
      clientY: 44,
    });

    resize({ width: 440, height: 640 });
    fireEvent.pointerDown(canvas, {
      ...touch,
      pointerId: 2,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerUp(canvas, { ...touch, pointerId: 1 });
    fireEvent.pointerUp(canvas, { ...touch, pointerId: 2 });

    expect(onStrokeAdd).not.toHaveBeenCalled();
  });

  it('지우는 중에 둘째 손가락이 닿았다 떨어지면 옛 자리부터 이어 지우지 않는다', () => {
    const commit = vi.fn();
    const { canvas } = setup(
      [dot('s1', 0.25, 0.25), dot('mid', 0.475, 0.5)],
      'eraser',
      true,
      commit
    );
    const touch = { pointerType: 'touch', pressure: 0.5, buttons: 1 };
    const first = { ...touch, pointerId: 1, isPrimary: true };
    fireEvent.pointerDown(canvas, { ...first, clientX: 160, clientY: 110 });
    // 둘째 접촉은 손바닥만 한 크기라 그 뗌은 지우개를 끝내지 않는다.
    const second = { ...touch, pointerId: 2, width: 60, height: 60 };
    fireEvent.pointerDown(canvas, { ...second, clientX: 500, clientY: 50 });
    fireEvent.pointerUp(canvas, { ...second, clientX: 500, clientY: 50 });
    fireEvent.pointerMove(canvas, { ...first, clientX: 448, clientY: 330 });
    fireEvent.pointerUp(canvas, { ...first, clientX: 448, clientY: 330 });

    const left = commit.mock.calls.at(-1)![0].map((s: { id: string }) => s.id);
    expect(left).toContain('mid');
  });

  it('손가락 뗌을 놓쳐도 다음 첫 손가락으로 다시 쓸 수 있다', () => {
    const { canvas, onStrokeAdd } = setup([], 'pen', true);
    const touch = {
      pointerType: 'touch',
      pressure: 0.5,
      buttons: 1,
      isPrimary: true,
    };
    fireEvent.pointerDown(canvas, {
      ...touch,
      pointerId: 1,
      clientX: 64,
      clientY: 44,
    });
    // pointerup 이 오지 않은 채 새 첫 손가락이 닿는다.
    const next = { ...touch, pointerId: 7 };
    fireEvent.pointerDown(canvas, { ...next, clientX: 200, clientY: 200 });
    onStrokeAdd.mockClear();
    fireEvent.pointerMove(canvas, { ...next, clientX: 260, clientY: 220 });
    fireEvent.pointerUp(canvas, { ...next, clientX: 260, clientY: 220 });

    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
  });

  it('화면을 연 직후에도 손가락 첫 획을 받는다', () => {
    vi.spyOn(performance, 'now').mockReturnValue(100);
    const { canvas, onStrokeAdd } = setup([], 'pen', true);
    const at = {
      pointerId: 1,
      pointerType: 'touch',
      pressure: 0.5,
      buttons: 1,
      isPrimary: true,
    };
    fireEvent.pointerDown(canvas, { ...at, clientX: 64, clientY: 44 });
    fireEvent.pointerUp(canvas, { ...at, clientX: 64, clientY: 44 });

    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
  });

  it('누른 채 돌리면 다음 움직임 전에도 쓰던 획이 보인다', () => {
    const { canvas, resize, drawnAt } = setup([]);
    const at = { pointerId: 1, pointerType: 'pen', pressure: 0.5, buttons: 1 };
    fireEvent.pointerDown(canvas, { ...at, clientX: 64, clientY: 44 });
    fireEvent.pointerMove(canvas, { ...at, clientX: 320, clientY: 220 });

    resize({ width: 440, height: 640 });

    expect(drawnAt().length).toBeGreaterThan(0);
  });
});
