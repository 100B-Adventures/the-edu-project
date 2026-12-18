'use client';

import type { MouseEvent, ReactNode } from 'react';

import { cn } from '@/shared/lib/utils';

import { PinMarker, type PinMarkerProps } from './pin-marker';

type PinOverlayProps = {
  pins: PinMarkerProps[];
  /** 선생님만 넘긴다. 그림을 누른 자리를 그림 기준 0~1 로 돌려준다. */
  onImageTap?: (x: number, y: number) => void;
  /** 그 자리에서 쓰는 종이: 표식 위에서 끌기 시작해도 필기가 된다. */
  drawThrough?: boolean;
  /** 그림(보통 <Image>) */
  children: ReactNode;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** 그림 위에 번호 표식을 겹친다. 좌표는 그림 박스 기준 0~1 이라 화면 폭이 달라도 같은 자리에 선다. */
export const PinOverlay = ({
  pins,
  onImageTap,
  drawThrough,
  children,
}: PinOverlayProps) => {
  const tap = (event: MouseEvent<HTMLDivElement>) => {
    if (!onImageTap) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    onImageTap(
      clamp((event.clientX - box.left) / box.width),
      clamp((event.clientY - box.top) / box.height)
    );
  };
  return (
    <div
      role="presentation"
      data-testid="pin-overlay"
      onClick={tap}
      className={cn('relative', onImageTap && 'cursor-crosshair')}
    >
      {children}
      {pins.map((pin, i) => (
        <PinMarker
          key={`${pin.index}-${pin.x}-${pin.y}-${i}`}
          drawThrough={drawThrough}
          {...pin}
        />
      ))}
    </div>
  );
};
