import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Stroke } from '../types';
import { DrawingCanvas } from './drawing-canvas';

const pageSize = { width: 600, height: 400 };

const bar: Stroke = {
  id: 'bar',
  pageNumber: 0,
  points: [
    { x: 0.1, y: 0.5, pressure: 0.5 },
    { x: 0.9, y: 0.5, pressure: 0.5 },
  ],
  color: '#1d1f23',
  size: 4,
  tool: 'pen',
  layoutWidth: pageSize.width,
  layoutHeight: pageSize.height,
};

beforeEach(() => {
  class TestPointerEvent extends MouseEvent {
    readonly pointerId: number;
    readonly pointerType: string;
    readonly pressure: number;
    readonly width: number;
    readonly height: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? '';
      this.pressure = init.pressure ?? 0;
      this.width = init.width ?? 1;
      this.height = init.height ?? 1;
    }
  }
  vi.stubGlobal('PointerEvent', TestPointerEvent);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: vi.fn(() => ({
      canvas: { width: pageSize.width, height: pageSize.height },
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      globalAlpha: 1,
      fillStyle: '',
    })),
  });
  for (const name of ['setPointerCapture', 'releasePointerCapture'] as const) {
    Object.defineProperty(HTMLCanvasElement.prototype, name, {
      configurable: true,
      value: vi.fn(),
    });
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'hasPointerCapture', {
    configurable: true,
    value: vi.fn(() => true),
  });
  vi.stubGlobal('Path2D', class Path2D {});
});

type Props = Partial<React.ComponentProps<typeof DrawingCanvas>>;

function setup(props: Props = {}) {
  const onStrokeAdd = vi.fn();
  const onStrokesCommit = vi.fn();
  const view = render(
    <DrawingCanvas
      strokes={[]}
      tool="pen"
      color="#1d1f23"
      size={4}
      pageSize={pageSize}
      onStrokeAdd={onStrokeAdd}
      onStrokeErase={vi.fn()}
      onStrokesCommit={onStrokesCommit}
      touchGestures
      {...props}
    />
  );
  const canvas = view.container.querySelector('canvas')!;
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: pageSize.width,
    bottom: pageSize.height,
    width: pageSize.width,
    height: pageSize.height,
    toJSON: () => ({}),
  });
  return { canvas, onStrokeAdd, onStrokesCommit };
}

const drag = (
  canvas: HTMLElement,
  pointerType: string,
  from: [number, number],
  to: [number, number],
  extra: Record<string, unknown> = {},
  pointerId = 1
) => {
  const base = { pointerId, pointerType, ...extra };
  fireEvent.pointerDown(canvas, {
    ...base,
    buttons: 1,
    clientX: from[0],
    clientY: from[1],
  });
  fireEvent.pointerMove(canvas, {
    ...base,
    buttons: 1,
    clientX: to[0],
    clientY: to[1],
  });
  fireEvent.pointerUp(canvas, {
    ...base,
    buttons: 0,
    clientX: to[0],
    clientY: to[1],
  });
};

describe('TC-320-01 입력표: pointerType × 손가락으로 쓰기', () => {
  it('[정상] 펜 끝·마우스는 손가락 설정과 무관하게 획을 만든다', () => {
    for (const pointerType of ['pen', 'mouse']) {
      const { canvas, onStrokeAdd } = setup({ fingerWrite: false });
      drag(canvas, pointerType, [50, 60], [150, 90]);
      expect(onStrokeAdd, pointerType).toHaveBeenCalledTimes(1);
    }
  });

  it('[거절] 손가락으로 쓰기가 꺼져 있으면 손가락 한 개 끌기는 획이 아니다(스크롤 몫)', () => {
    const { canvas, onStrokeAdd } = setup({ fingerWrite: false });
    drag(canvas, 'touch', [50, 60], [150, 90]);
    expect(onStrokeAdd).not.toHaveBeenCalled();
  });

  it('[정상] 손가락으로 쓰기가 켜져 있으면 손가락 한 개 끌기가 획을 만든다', () => {
    const { canvas, onStrokeAdd } = setup({ fingerWrite: true });
    drag(canvas, 'touch', [50, 60], [150, 90]);
    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
  });

  it('[거절] 손바닥(넓은 접촉, 40×40 초과)은 켜진 상태에서도 무시한다', () => {
    const { canvas, onStrokeAdd } = setup({ fingerWrite: true });
    drag(canvas, 'touch', [50, 60], [150, 90], { width: 60, height: 60 });
    expect(onStrokeAdd).not.toHaveBeenCalled();
  });

  it('[거절] 손가락이 둘 닿으면 쓰던 획은 버려지고 기록되지 않는다', () => {
    const { canvas, onStrokeAdd } = setup({ fingerWrite: true });
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: 'touch',
      buttons: 1,
      clientX: 50,
      clientY: 60,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: 'touch',
      buttons: 1,
      clientX: 80,
      clientY: 70,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: 'touch',
      buttons: 1,
      clientX: 300,
      clientY: 200,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 1,
      pointerType: 'touch',
      buttons: 0,
      clientX: 80,
      clientY: 70,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 2,
      pointerType: 'touch',
      buttons: 0,
      clientX: 300,
      clientY: 200,
    });
    expect(onStrokeAdd).not.toHaveBeenCalled();
  });

  it('[경계] 펜이 방금(500ms 안) 닿았으면 손가락은 모두 무시한다', () => {
    const { canvas, onStrokeAdd } = setup({ fingerWrite: true });
    fireEvent.pointerDown(canvas, {
      pointerId: 9,
      pointerType: 'pen',
      buttons: 1,
      pressure: 0.5,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 9,
      pointerType: 'pen',
      buttons: 0,
      clientX: 10,
      clientY: 10,
    });
    onStrokeAdd.mockClear();
    drag(canvas, 'touch', [50, 60], [150, 90]);
    expect(onStrokeAdd).not.toHaveBeenCalled();
  });
});

describe('TC-320-11 지우개: 문지른 자리만 지운다', () => {
  it('[정상] 가로 획 위를 세로로 문지르면 그 자리만 도려내 조각 둘이 한 번에(기록 한 줄) 넘어온다', () => {
    const { canvas, onStrokesCommit } = setup({
      tool: 'eraser',
      strokes: [bar],
    });
    drag(canvas, 'mouse', [300, 190], [300, 215]);
    expect(onStrokesCommit).toHaveBeenCalledTimes(1);
    const next = onStrokesCommit.mock.calls[0]![0] as Stroke[];
    expect(next).toHaveLength(2);
    const gapLeft = next[0]!.points.at(-1)!.x * pageSize.width;
    const gapRight = next[1]!.points[0]!.x * pageSize.width;
    expect(gapLeft).toBeLessThan(300);
    expect(gapRight).toBeGreaterThan(300);
    expect(gapRight - gapLeft).toBeLessThanOrEqual(20);
  });

  it('[경계] 아무 획에도 안 닿는 문지름은 기록(commit)을 만들지 않는다', () => {
    const { canvas, onStrokesCommit } = setup({
      tool: 'eraser',
      strokes: [bar],
    });
    drag(canvas, 'pen', [300, 40], [300, 70]);
    expect(onStrokesCommit).not.toHaveBeenCalled();
    const empty = setup({ tool: 'eraser', strokes: [] });
    drag(empty.canvas, 'mouse', [300, 190], [300, 215]);
    expect(empty.onStrokesCommit).not.toHaveBeenCalled();
  });

  it('[정상] 펜으로 문질러도 같다(pen·mouse 둘 다)', () => {
    const { canvas, onStrokesCommit } = setup({
      tool: 'eraser',
      strokes: [bar],
    });
    drag(canvas, 'pen', [200, 195], [200, 210], { pressure: 0.5 });
    expect(onStrokesCommit).toHaveBeenCalledTimes(1);
  });
});

describe('고른 사진을 푸는 누름(AC-85i)', () => {
  it('[거절] 손가락·마우스로 바깥을 눌러 푸는 누름에는 획이 없다', () => {
    for (const pointerType of ['touch', 'mouse']) {
      const onSelect = vi.fn();
      const { canvas, onStrokeAdd } = setup({
        fingerWrite: true,
        photoPointer: { hit: () => null, selected: 'p1', onSelect },
      });
      drag(canvas, pointerType, [50, 60], [52, 61]);
      expect(onSelect, pointerType).toHaveBeenCalledWith(null);
      expect(onStrokeAdd, pointerType).not.toHaveBeenCalled();
    }
  });
});

describe('지우개를 든 채 고른 사진 바깥 누름(AC-85i)', () => {
  it('[정상] 고르기만 풀고 지우지 않는다', () => {
    const onSelect = vi.fn();
    const { canvas, onStrokesCommit } = setup({
      tool: 'eraser',
      strokes: [bar],
      fingerWrite: true,
      photoPointer: { hit: () => null, selected: 'p1', onSelect },
    });
    drag(canvas, 'mouse', [60, 200], [540, 200]);
    expect(onSelect).toHaveBeenCalledWith(null);
    expect(onStrokesCommit).not.toHaveBeenCalled();
  });
});
