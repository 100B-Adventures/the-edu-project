import type { ComponentProps } from 'react';

import { PinAuthorBadge } from './pin-author';

type Pin = ComponentProps<typeof PinAuthorBadge>['pin'] & {
  id: number;
  x: number;
  y: number;
  body: string;
};

/** 열린 선생님 핀의 말풍선(시안 note-view .pin2.open span). 핀 옆에 서고 오른쪽 절반의 핀은 왼쪽으로 편다. */
export const PinBubbles = ({ pins }: { pins: Pin[] }) =>
  pins.map((pin) => (
    <aside
      key={pin.id}
      data-testid="pin-detail"
      aria-label="핀 설명"
      style={{
        top: `${pin.y * 100}%`,
        ...(pin.x > 0.5
          ? { right: `${(1 - pin.x) * 100 + 4}%` }
          : { left: `${pin.x * 100 + 4}%` }),
      }}
      className="rounded-card shadow-popover p-card-pad gap-inline-gap absolute z-10 flex w-[min(60%,16rem)] -translate-y-1/2 flex-col bg-white"
    >
      <PinAuthorBadge pin={pin} />
      <p className="font-body2-normal text-text-main">{pin.body}</p>
    </aside>
  ));
