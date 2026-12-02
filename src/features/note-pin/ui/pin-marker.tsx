import type { MouseEvent } from 'react';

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
};

/** 승인 시안(note-view.html .pin2): 물방울 모양 표식. 누름 영역은 44px, 그려지는 크기는 그 안의 32px. */
export const PinMarker = ({
  index,
  x,
  y,
  resolved,
  kind,
  selected,
  onClick,
}: PinMarkerProps) => {
  const label = kind === 'AI' ? 'AI' : String(index);
  const state = resolved ? '해결됨' : '아직 안 고침';
  const handle = (event: MouseEvent) => {
    event.stopPropagation();
    onClick?.();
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
      aria-label={`${kind === 'AI' ? 'AI 핀' : `핀 ${index}`} · ${state}`}
      onClick={handle}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      className="min-h-touch-min min-w-touch-min absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
    >
      <span
        className={cn(
          'shadow-popover flex size-8 -rotate-45 items-center justify-center rounded-full rounded-bl-none',
          kind === 'AI' ? 'bg-gray-11' : 'bg-orange-9',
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
