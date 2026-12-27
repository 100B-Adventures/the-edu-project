import { type MouseEvent, type PointerEvent, useRef } from 'react';

import { useFingerWrite } from '@/shared/components/drawing/model/use-finger-write';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

export type PinMarkerProps = {
  /** 1부터 붙는 번호. AI 핀은 번호 대신 'AI' 를 그린다. */
  index: number;
  /** 그림 기준 0~1 정규화 좌표 */
  x: number;
  y: number;
  resolved: boolean;
  kind: 'TEACHER' | 'AI';
  /** 받은 것·할 일에서 넘어온 핀처럼 지금 펼쳐진 핀을 강조한다. */
  selected?: boolean;
  onClick?: () => void;
  /** 그 자리에서 쓰는 종이 위 표식: 표식 위에서 끌기 시작해도 필기가 시작된다(짧은 누름만 핀을 연다). */
  drawThrough?: boolean;
};

/** 이 거리(px) 넘게 끌면 누름이 아니라 필기다. */
const DRAG_PX = 6;

/** 승인 시안(note-view.html .pin2): 물방울 모양 표식. 누름 영역은 44px, 그려지는 크기는 그 안의 32px. */
export const PinMarker = ({
  index,
  x,
  y,
  resolved,
  kind,
  selected,
  onClick,
  drawThrough,
}: PinMarkerProps) => {
  const { fingerWrite } = useFingerWrite();
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  const forwarded = useRef(false);
  const label = kind === 'AI' ? 'AI' : String(index);
  const state = resolved ? '해결됨' : '아직 안 고침';
  const handle = (event: MouseEvent) => {
    event.stopPropagation();
    if (forwarded.current) {
      forwarded.current = false;
      return;
    }
    onClick?.();
  };
  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    forwarded.current = false;
    down.current = null;
    if (!drawThrough || event.button !== 0) return;
    if (event.pointerType === 'touch' && !fingerWrite) return;
    down.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    // 마우스·펜은 붙잡지 않으면 첫 움직임이 표식 밖일 때 여기로 오지 않는다. 필기 칸이 누름을 받으면 그 칸이 다시 붙잡는다.
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  // 표식 위에서 시작한 끌기는 아래 필기 칸이 받도록 그 자리의 누름을 그 칸에 넘긴다(이어지는 움직임은 칸이 붙잡는다).
  const onMove = (event: PointerEvent<HTMLButtonElement>) => {
    const start = down.current;
    if (!start || start.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_PX)
      return;
    down.current = null;
    const canvas = event.currentTarget
      .closest('[data-testid="pin-overlay"]')
      ?.querySelector<HTMLCanvasElement>('canvas[data-drawing-surface]');
    if (!canvas) return;
    forwarded.current = true;
    // 지우개는 캔버스가 다시 붙잡지 않는다. 먼저 놓아야 이어지는 움직임이 아래 칸으로 간다.
    if (event.currentTarget.hasPointerCapture?.(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    canvas.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        isPrimary: event.isPrimary,
        button: 0,
        buttons: 1,
        clientX: start.x,
        clientY: start.y,
        pressure: event.pressure || 0.5,
        width: event.width,
        height: event.height,
      })
    );
  };
  return (
    <Button
      variant="unstyled"
      type="button"
      data-testid="pin-marker"
      data-x={x}
      data-y={y}
      data-resolved={resolved}
      data-kind={kind}
      data-selected={selected ? 'true' : undefined}
      // AI 코멘트는 고치는 일감이 아니라서 상태를 읽지 않는다.
      aria-label={kind === 'AI' ? 'AI 핀' : `핀 ${index} · ${state}`}
      onClick={handle}
      // 필기로 넘긴 누름은 click 이 표식에 안 올 수 있어, 남은 표시가 자판 누름을 삼키지 않게 지운다.
      onKeyDown={() => (forwarded.current = false)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => (down.current = null)}
      onPointerCancel={() => (down.current = null)}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      className={cn(
        'min-h-touch-min min-w-touch-min absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center',
        // 손가락으로 쓰는 종이에서는 한 손가락 끌기가 화면 스크롤이 아니라 필기다(두 손가락 확대는 남긴다).
        drawThrough && fingerWrite && 'touch-pinch-zoom'
      )}
    >
      <span
        className={cn(
          'shadow-popover flex size-8 -rotate-45 items-center justify-center rounded-full rounded-bl-none',
          kind === 'AI' ? 'bg-ai-mark' : 'bg-orange-9',
          resolved && 'opacity-40',
          selected && 'ring-orange-11 ring-4'
        )}
      >
        <b className="font-caption-heading text-gray-white rotate-45">
          {label}
        </b>
      </span>
    </Button>
  );
};
