import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PinOverlay } from './pin-overlay';

const rect = {
  left: 100,
  top: 50,
  width: 200,
  height: 400,
  right: 300,
  bottom: 450,
  x: 100,
  y: 50,
  toJSON: () => ({}),
};

describe('T-PIN-OV 그림 위 핀 표식', () => {
  it('T-PIN-OV1 그림을 누르면 그림 기준 0~1 좌표를 돌려준다', () => {
    const onTap = vi.fn();
    render(
      <PinOverlay
        pins={[]}
        onImageTap={onTap}
      >
        <div />
      </PinOverlay>
    );
    const box = screen.getByTestId('pin-overlay');
    box.getBoundingClientRect = () => rect as DOMRect;
    fireEvent.click(box, { clientX: 150, clientY: 250 });
    expect(onTap).toHaveBeenCalledWith(0.25, 0.5);
  });

  it('T-PIN-OV2 그림 밖을 눌러도 0~1 로 자른다', () => {
    const onTap = vi.fn();
    render(
      <PinOverlay
        pins={[]}
        onImageTap={onTap}
      >
        <div />
      </PinOverlay>
    );
    const box = screen.getByTestId('pin-overlay');
    box.getBoundingClientRect = () => rect as DOMRect;
    fireEvent.click(box, { clientX: 10, clientY: 900 });
    expect(onTap).toHaveBeenCalledWith(0, 1);
  });

  it('T-PIN-OV3 표식을 누르면 그림 누름으로 번지지 않고 표식 동작만 한다', () => {
    const onTap = vi.fn();
    const onPin = vi.fn();
    render(
      <PinOverlay
        pins={[
          {
            index: 1,
            x: 0.24,
            y: 0.3,
            resolved: false,
            kind: 'TEACHER',
            onClick: onPin,
          },
        ]}
        onImageTap={onTap}
      >
        <div />
      </PinOverlay>
    );
    fireEvent.click(screen.getByTestId('pin-marker'));
    expect(onPin).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('T-PIN-OV4 표식은 좌표를 % 로 두고 해결 여부를 읽을 수 있게 한다', () => {
    render(
      <PinOverlay
        pins={[
          { index: 2, x: 0.56, y: 0.62, resolved: true, kind: 'TEACHER' },
          { index: 3, x: 0.7, y: 0.2, resolved: false, kind: 'AI' },
        ]}
      >
        <div />
      </PinOverlay>
    );
    const markers = screen.getAllByTestId('pin-marker');
    expect(markers[0]?.style.left).toMatch(/^56(\.0+1?)?%$/);
    expect(markers[0]?.getAttribute('aria-label')).toBe('핀 2 · 해결됨');
    expect(markers[1]?.getAttribute('aria-label')).toBe('AI 핀 · 아직 안 고침');
  });
});
