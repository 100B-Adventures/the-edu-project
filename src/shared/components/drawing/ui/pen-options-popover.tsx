'use client';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Redo2, Trash2 } from 'lucide-react';

import { PAD_COLORS, PEN_SIZES } from './solution-drawing-pad';

const iconButton =
  'rounded-control-compact min-h-touch-min min-w-touch-min flex items-center justify-center disabled:opacity-30';

/**
 * 펜을 이미 고른 채 한 번 더 누르면 열리는 색·굵기 칸(시안 solve.html .penpop, 716줄).
 * 문제 풀이·노트 쓰기·노트 상세가 같은 칸을 쓴다. 위에 뜨므로 아래 막대 안에서 잘리지 않게 높은 층에 둔다.
 */
export const PenOptionsPopover = ({
  color,
  size,
  onColor,
  onSize,
  canRedo,
  onRedo,
  hasStrokes,
  onClear,
  className,
  testId = 'pen-options-popover',
}: {
  color: string;
  size: number;
  onColor: (color: string) => void;
  onSize: (size: number) => void;
  canRedo?: boolean;
  onRedo?: () => void;
  hasStrokes?: boolean;
  onClear?: () => void;
  className?: string;
  testId?: string;
}) => (
  <div
    role="group"
    aria-label="펜 색과 굵기"
    data-testid={testId}
    className={cn(
      'border-line-line1 rounded-card gap-inline-gap absolute bottom-full left-0 z-(--z-layer-chrome) mb-2 flex items-center border bg-white p-2 shadow-lg',
      className
    )}
  >
    {PAD_COLORS.map((c) => (
      <Button
        variant="unstyled"
        key={c}
        type="button"
        aria-label={`색상 ${c}`}
        aria-pressed={color === c}
        onClick={() => onColor(c)}
        className="min-h-touch-min min-w-touch-min flex items-center justify-center"
      >
        <span
          className={cn(
            'block size-6 rounded-full',
            color === c && 'outline-2 outline-offset-2'
          )}
          style={{ backgroundColor: c, outlineColor: c }}
        />
      </Button>
    ))}
    <span
      className="bg-line-line1 h-6 w-px"
      aria-hidden
    />
    {PEN_SIZES.map((sz) => (
      <Button
        variant="unstyled"
        key={sz}
        type="button"
        aria-label={`굵기 ${sz}`}
        aria-pressed={size === sz}
        onClick={() => onSize(sz)}
        className={cn(
          iconButton,
          size === sz ? 'bg-orange-1' : 'hover:bg-gray-1'
        )}
      >
        <span
          className="bg-gray-12 block rounded-full"
          style={{ width: sz + 2, height: sz + 2 }}
        />
      </Button>
    ))}
    {onRedo && (
      <>
        <span
          className="bg-line-line1 h-6 w-px"
          aria-hidden
        />
        <Button
          variant="unstyled"
          type="button"
          aria-label="다시 실행"
          disabled={!canRedo}
          onClick={onRedo}
          className={cn(iconButton, 'text-gray-9')}
        >
          <Redo2 size={18} />
        </Button>
      </>
    )}
    {onClear && (
      <Button
        variant="unstyled"
        type="button"
        aria-label="전체 지우기"
        disabled={!hasStrokes}
        onClick={onClear}
        className={cn(iconButton, 'text-gray-9')}
      >
        <Trash2 size={18} />
      </Button>
    )}
  </div>
);
