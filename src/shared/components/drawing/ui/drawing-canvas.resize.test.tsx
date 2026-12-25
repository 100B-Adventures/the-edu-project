import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DrawingCanvas } from './drawing-canvas';

const ctx = {
  canvas: { width: 640, height: 440 },
  beginPath: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  clearRect: vi.fn(),
  drawImage: vi.fn(),
  globalAlpha: 1,
  fillStyle: '',
};

describe('필기 캔버스 크기 변경', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: vi.fn(() => ctx),
    });
    vi.stubGlobal('Path2D', class Path2D {});
  });

  it.each([
    ['넓어질 때', { width: 800, height: 440 }],
    ['높아질 때', { width: 640, height: 520 }],
  ])('전체화면·나눔 끌기로 %s 이미 쓴 필기를 다시 그린다', (_, next) => {
    const strokes = [
      {
        id: 's1',
        pageNumber: 0,
        points: [{ x: 0.5, y: 0.5, pressure: 0.5 }],
        color: '#1a1a1a',
        size: 5,
        tool: 'pen' as const,
      },
    ];
    const view = (pageSize: { width: number; height: number }) => (
      <DrawingCanvas
        strokes={strokes}
        tool="pen"
        color="#1a1a1a"
        size={5}
        pageSize={pageSize}
        onStrokeAdd={vi.fn()}
        onStrokeErase={vi.fn()}
      />
    );
    const { rerender } = render(view({ width: 640, height: 440 }));
    ctx.fill.mockClear();
    ctx.drawImage.mockClear();

    rerender(view(next));

    expect(
      ctx.fill.mock.calls.length + ctx.drawImage.mock.calls.length
    ).toBeGreaterThan(0);
  });
});
