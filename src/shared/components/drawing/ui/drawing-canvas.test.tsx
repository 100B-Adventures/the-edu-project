import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DrawingCanvas } from './drawing-canvas';

const pageSize = { width: 640, height: 440 };

describe('BUG-QA-01 마우스 손풀이 계약', () => {
  beforeEach(() => {
    class TestPointerEvent extends MouseEvent {
      readonly pointerId: number;
      readonly pointerType: string;
      readonly pressure: number;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? '';
        this.pressure = init.pressure ?? 0;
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
    Object.defineProperty(HTMLCanvasElement.prototype, 'setPointerCapture', {
      configurable: true,
      value: vi.fn(),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'hasPointerCapture', {
      configurable: true,
      value: vi.fn(() => true),
    });
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'releasePointerCapture',
      {
        configurable: true,
        value: vi.fn(),
      }
    );
    vi.stubGlobal('Path2D', class Path2D {});
  });

  function renderCanvas(onStrokeAdd = vi.fn()) {
    const view = render(
      <DrawingCanvas
        strokes={[]}
        tool="pen"
        color="#1a1a1a"
        size={5}
        pageSize={pageSize}
        onStrokeAdd={onStrokeAdd}
        onStrokeErase={vi.fn()}
      />
    );
    const canvas = view.container.querySelector('canvas');
    if (!canvas) throw new Error('드로잉 캔버스가 없습니다.');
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
    return { canvas, onStrokeAdd };
  }

  it('[BUG-QA-01 정상] 주 마우스 드래그는 포인터 종료 시 한 획을 저장한다', () => {
    const { canvas, onStrokeAdd } = renderCanvas();

    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 1,
      clientX: 40,
      clientY: 60,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 1,
      clientX: 120,
      clientY: 140,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 0,
      clientX: 160,
      clientY: 180,
    });

    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
    expect(onStrokeAdd.mock.calls[0]?.[0].points.length).toBeGreaterThanOrEqual(
      2
    );
  });

  it('[BUG-QA-01 거절] 왼쪽 버튼이 누르지 않은 마우스 이동은 획으로 저장하지 않는다', () => {
    const { canvas, onStrokeAdd } = renderCanvas();

    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: 'mouse',
      buttons: 0,
      clientX: 40,
      clientY: 60,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 2,
      pointerType: 'mouse',
      buttons: 0,
      clientX: 120,
      clientY: 140,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: 2,
      pointerType: 'mouse',
      buttons: 0,
      clientX: 160,
      clientY: 180,
    });

    expect(onStrokeAdd).not.toHaveBeenCalled();
  });
});

describe('F5 노트 필기 입력 계약: 펜·마우스는 쓰고, 손가락은 스크롤·확대에만 쓴다', () => {
  beforeEach(() => {
    class TestPointerEvent extends MouseEvent {
      readonly pointerId: number;
      readonly pointerType: string;
      readonly pressure: number;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
        this.pointerType = init.pointerType ?? '';
        this.pressure = init.pressure ?? 0;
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
    for (const name of [
      'setPointerCapture',
      'releasePointerCapture',
      'hasPointerCapture',
    ])
      Object.defineProperty(HTMLCanvasElement.prototype, name, {
        configurable: true,
        value: vi.fn(() => true),
      });
    vi.stubGlobal('Path2D', class Path2D {});
  });

  const setup = () => {
    const onStrokeAdd = vi.fn();
    const view = render(
      <div
        data-testid="scroller"
        style={{ overflowY: 'auto' }}
      >
        <DrawingCanvas
          strokes={[]}
          tool="pen"
          color="#1a1a1a"
          size={5}
          pageSize={pageSize}
          onStrokeAdd={onStrokeAdd}
          onStrokeErase={vi.fn()}
          touchGestures
        />
      </div>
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
    const scroller = view.getByTestId('scroller');
    Object.defineProperty(scroller, 'scrollHeight', { value: 2000 });
    Object.defineProperty(scroller, 'clientHeight', { value: 500 });
    return { canvas, onStrokeAdd, scroller };
  };

  const drag = (
    canvas: HTMLCanvasElement,
    pointerType: string,
    id = 1,
    dy = -80
  ) => {
    fireEvent.pointerDown(canvas, {
      pointerId: id,
      pointerType,
      buttons: 1,
      pressure: 0.5,
      clientX: 40,
      clientY: 200,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: id,
      pointerType,
      buttons: 1,
      pressure: 0.5,
      clientX: 120,
      clientY: 200 + dy,
    });
    fireEvent.pointerUp(canvas, {
      pointerId: id,
      pointerType,
      buttons: 0,
      clientX: 160,
      clientY: 200 + dy,
    });
  };

  it('[F5-IN-1 정상] 펜(pointerType pen)으로 끌면 한 획이 남는다', () => {
    const { canvas, onStrokeAdd } = setup();
    drag(canvas, 'pen');
    expect(onStrokeAdd).toHaveBeenCalledTimes(1);
  });

  it('[F5-IN-2 거절] 손가락(touch) 한 개로 끌면 획이 남지 않고 스크롤 영역이 움직인다', () => {
    const { canvas, onStrokeAdd, scroller } = setup();
    scroller.scrollTop = 100;
    drag(canvas, 'touch', 1, -80);
    expect(onStrokeAdd).not.toHaveBeenCalled();
    expect(scroller.scrollTop).toBe(180);
  });

  it('[F5-IN-3 거절] 두 손가락이 닿아도 획이 남지 않는다', () => {
    const { canvas, onStrokeAdd } = setup();
    fireEvent.pointerDown(canvas, {
      pointerId: 1,
      pointerType: 'touch',
      buttons: 1,
      clientX: 40,
      clientY: 200,
    });
    fireEvent.pointerDown(canvas, {
      pointerId: 2,
      pointerType: 'touch',
      buttons: 1,
      clientX: 90,
      clientY: 200,
    });
    fireEvent.pointerMove(canvas, {
      pointerId: 1,
      pointerType: 'touch',
      buttons: 1,
      clientX: 20,
      clientY: 200,
    });
    fireEvent.pointerUp(canvas, { pointerId: 1, pointerType: 'touch' });
    fireEvent.pointerUp(canvas, { pointerId: 2, pointerType: 'touch' });
    expect(onStrokeAdd).not.toHaveBeenCalled();
  });

  it('[F5-IN-4 정상] 손가락 제스처를 켜면 두 손가락 확대만 브라우저에 맡기고 펜·한 손가락 끌기는 캔버스가 받는다', () => {
    const { canvas } = setup();
    expect(canvas.style.touchAction).toBe('pinch-zoom');
  });
});
