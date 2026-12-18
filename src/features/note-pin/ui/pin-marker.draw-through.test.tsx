import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PinOverlay } from './pin-overlay';

// jsdom 에는 PointerEvent 가 없어 MouseEvent 에 포인터 값을 얹은 대역을 쓴다.
class FakePointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  pressure: number;
  width: number;
  height: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? 'mouse';
    this.isPrimary = init.isPrimary ?? true;
    this.pressure = init.pressure ?? 0;
    this.width = init.width ?? 1;
    this.height = init.height ?? 1;
  }
}
vi.stubGlobal('PointerEvent', FakePointerEvent);

const pin = (onClick: () => void) => ({
  index: 1,
  x: 0.5,
  y: 0.5,
  resolved: false,
  kind: 'TEACHER' as const,
  onClick,
});

const setup = (drawThrough: boolean) => {
  const onClick = vi.fn();
  const downs: PointerEvent[] = [];
  render(
    <PinOverlay
      pins={[pin(onClick)]}
      drawThrough={drawThrough}
    >
      <canvas data-drawing-surface />
    </PinOverlay>
  );
  const canvas = document.querySelector('canvas')!;
  canvas.addEventListener('pointerdown', (e) => downs.push(e as PointerEvent));
  return { onClick, downs, marker: screen.getByTestId('pin-marker') };
};

const drag = (marker: Element, to: number) => {
  fireEvent.pointerDown(marker, {
    pointerId: 7,
    pointerType: 'pen',
    button: 0,
    clientX: 100,
    clientY: 100,
  });
  fireEvent.pointerMove(marker, {
    pointerId: 7,
    pointerType: 'pen',
    clientX: 100 + to,
    clientY: 100,
  });
  fireEvent.pointerUp(marker, { pointerId: 7, pointerType: 'pen' });
  fireEvent.click(marker);
};

describe('T-PIN-DT 표식 위에서 시작한 필기(12-19 QA UF-19 1031, 회장 12-17 "필기 안되고")', () => {
  it('T-PIN-DT1 쓰는 종이의 표식 위에서 끌기 시작하면 필기 칸에 시작한 자리 그대로 누름이 넘어가고 핀은 안 열린다', () => {
    const { onClick, downs, marker } = setup(true);
    drag(marker, 40);
    expect(downs).toHaveLength(1);
    expect(downs[0]).toMatchObject({
      pointerId: 7,
      pointerType: 'pen',
      clientX: 100,
      clientY: 100,
    });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('T-PIN-DT2 거절: 거의 안 움직인 짧은 누름은 필기가 아니라 핀을 연다', () => {
    const { onClick, downs, marker } = setup(true);
    drag(marker, 2);
    expect(downs).toHaveLength(0);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('T-PIN-DT3 거절: 쓰는 종이가 아니면(선생님 화면 등) 끌어도 넘기지 않는다', () => {
    const { downs, marker } = setup(false);
    drag(marker, 40);
    expect(downs).toHaveLength(0);
  });
});
