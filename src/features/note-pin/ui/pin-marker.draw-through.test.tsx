import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PinOverlay } from './pin-overlay';

const finger = vi.hoisted(() => ({ write: true }));
vi.mock('@/shared/components/drawing/model/use-finger-write', () => ({
  useFingerWrite: () => ({ fingerWrite: finger.write }),
}));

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
afterEach(() => {
  finger.write = true;
});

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

const press = (marker: Element) =>
  fireEvent.pointerDown(marker, {
    pointerId: 7,
    pointerType: 'mouse',
    button: 0,
    clientX: 100,
    clientY: 100,
  });

describe('T-PIN-DT 넘긴 뒤 누름과 밖에서 뗀 누름(PR #1040 리뷰)', () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('T-PIN-DT8 획을 넘기고 손을 뗀 뒤에는 누름 없는 click(보조 기술)도 핀을 연다', () => {
    vi.useFakeTimers();
    const { onClick, marker } = setup(true);
    press(marker);
    fireEvent.pointerMove(marker, { pointerId: 7, clientX: 140, clientY: 100 });
    // 뗌은 필기 칸에서 난다(표식에는 click 이 오지 않는다).
    fireEvent.pointerUp(document.querySelector('canvas')!, { pointerId: 7 });
    vi.runAllTimers();
    fireEvent.click(marker);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['밖', 130, 0],
    ['안', 103, 1],
  ])(
    'T-PIN-DT9 표식 %s에서 손을 떼면 핀을 연 횟수가 맞다',
    (_where, upX, times) => {
      const { onClick, marker } = setup(true);
      vi.spyOn(marker, 'getBoundingClientRect').mockReturnValue({
        left: 60,
        right: 104,
        top: 78,
        bottom: 122,
        width: 44,
        height: 44,
      } as DOMRect);
      press(marker);
      fireEvent.pointerUp(marker, {
        pointerId: 7,
        clientX: upX,
        clientY: 100,
      });
      fireEvent.click(marker);
      expect(onClick).toHaveBeenCalledTimes(times);
    }
  );
});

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

  it('T-PIN-DT4 쓰는 종이의 표식은 누르는 순간 포인터를 붙잡아, 첫 움직임이 표식 밖이어도 놓치지 않는다', () => {
    const { marker } = setup(true);
    const capture = vi.fn();
    marker.setPointerCapture = capture;
    fireEvent.pointerDown(marker, {
      pointerId: 7,
      pointerType: 'pen',
      button: 0,
    });
    expect(capture).toHaveBeenCalledWith(7);
  });

  it('T-PIN-DT5 거절: 쓰는 종이가 아니면 붙잡지 않고, 손가락 필기를 끈 손가락도 붙잡지 않는다', () => {
    const readOnly = setup(false);
    const capture = vi.fn();
    readOnly.marker.setPointerCapture = capture;
    fireEvent.pointerDown(readOnly.marker, { pointerId: 7, button: 0 });
    cleanup();

    finger.write = false;
    const writing = setup(true);
    writing.marker.setPointerCapture = capture;
    fireEvent.pointerDown(writing.marker, {
      pointerId: 7,
      pointerType: 'touch',
      button: 0,
    });
    expect(capture).not.toHaveBeenCalled();
    expect(writing.marker).not.toHaveClass('touch-pinch-zoom');
  });

  it('T-PIN-DT6 손가락으로 쓰기가 켜진 쓰는 종이의 표식은 한 손가락 끌기를 화면 스크롤에 넘기지 않는다', () => {
    expect(setup(true).marker).toHaveClass('touch-pinch-zoom');
  });

  it('T-PIN-DT7 필기로 넘긴 뒤 누름 사건이 표식에 오지 않아도 다음 자판 누름은 핀을 연다', () => {
    const { marker, onClick } = setup(true);
    fireEvent.pointerDown(marker, {
      pointerId: 7,
      pointerType: 'pen',
      button: 0,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(marker, { pointerId: 7, clientX: 140, clientY: 100 });
    fireEvent.keyDown(marker, { key: 'Enter' });
    fireEvent.click(marker);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('T-PIN-DT3 거절: 쓰는 종이가 아니면(선생님 화면 등) 끌어도 넘기지 않는다', () => {
    const { downs, marker } = setup(false);
    drag(marker, 40);
    expect(downs).toHaveLength(0);
  });
});
