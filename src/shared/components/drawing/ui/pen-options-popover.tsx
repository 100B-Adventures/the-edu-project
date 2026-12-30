'use client';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import {
  PAD_COLORS,
  PAD_COLOR_NAMES,
  PEN_SIZES,
  PEN_SIZE_NAMES,
  penDotDiameter,
} from './pen-tokens';

/**
 * 펜을 이미 고른 채 한 번 더 누르면 열리는 색·굵기 창(시안 solve.html .penpop, 716줄).
 * 색 3(검정·회색·주황, 원 22) · 세로 구분선 · 굵기 2(가늘게·중간). 390 에서는 굵기 버튼이 없다(solve.html:172-174).
 * 도구 막대(EditToolbar) 하나만 이 창을 쓴다. 막대 위에 뜨므로 아래 막대 안에서 잘리지 않게 높은 층에 둔다.
 */
export const PenOptionsPopover = ({
  color,
  size,
  onColor,
  onSize,
  fingerWrite,
  onFingerWrite,
  className,
  testId = 'edit-pen-popover',
  noteStyle = false,
}: {
  color: string;
  size: number;
  onColor: (color: string) => void;
  onSize: (size: number) => void;
  /** 주어지면 맨 끝에 '손가락으로 쓰기' 토글을 둔다(AC-85o, 도구 막대 T4b). */
  fingerWrite?: boolean;
  onFingerWrite?: (on: boolean) => void;
  className?: string;
  testId?: string;
  /** 노트 화면 모양(시안 note-view.html .penpop): 굵기는 선 두 가지, 390 에서도 '손가락으로 쓰기' 글자. */
  noteStyle?: boolean;
}) => (
  <div
    role="group"
    aria-label="펜 색과 굵기"
    data-testid={testId}
    // 담은 도구 막대가 이 표시를 보고 바닥 시트 위로 올라온다(막대가 겹침 맥락을 만들어 창의 층만으로는 못 넘는다).
    data-toolbar-popup
    className={cn(
      'border-line-line1 rounded-card gap-inline-gap-xs shadow-odok-2 absolute bottom-[calc(100%+0.5rem)] left-4 z-(--z-layer-popup) flex items-center border bg-white px-2.5 py-2',
      className
    )}
  >
    {PAD_COLORS.map((c) => (
      <Button
        variant="unstyled"
        key={c}
        type="button"
        aria-label={PAD_COLOR_NAMES[c]}
        aria-pressed={color === c}
        data-testid={`edit-pen-color-${PAD_COLOR_NAMES[c]}`}
        onClick={() => onColor(c)}
        className="min-h-touch-min min-w-touch-min rounded-control-compact flex items-center justify-center"
      >
        <span
          className={cn(
            'block size-5.5 rounded-full',
            color === c && 'outline-text-main outline-2 outline-offset-3'
          )}
          style={{ backgroundColor: c }}
        />
      </Button>
    ))}
    <span
      className="bg-line-line1 max-shell:hidden h-7 w-px"
      aria-hidden
    />
    {PEN_SIZES.map((sz) => (
      <Button
        variant="unstyled"
        key={sz}
        type="button"
        aria-label={PEN_SIZE_NAMES[sz]}
        aria-pressed={size === sz}
        data-testid={`edit-pen-size-${sz}`}
        onClick={() => onSize(sz)}
        className="min-h-touch-min min-w-touch-min rounded-control-compact hover:bg-gray-1 max-shell:hidden flex items-center justify-center"
      >
        <span
          className="bg-text-main block rounded-full"
          data-testid={`edit-pen-size-mark-${sz}`}
          style={
            noteStyle
              ? { width: 14, height: sz === PEN_SIZES[0] ? 1.5 : 4 }
              : { width: penDotDiameter(sz), height: penDotDiameter(sz) }
          }
        />
      </Button>
    ))}
    {onFingerWrite && (
      <>
        <span
          className="bg-line-line1 h-7 w-px"
          aria-hidden
        />
        <Button
          variant="unstyled"
          type="button"
          role="switch"
          aria-checked={Boolean(fingerWrite)}
          aria-label="손가락으로 쓰기"
          data-testid="edit-finger-write"
          onClick={() => onFingerWrite(!fingerWrite)}
          className="min-h-touch-min gap-inline-gap-xs font-body2-heading text-text-main rounded-control-compact flex items-center px-1 whitespace-nowrap"
        >
          <span className={cn(!noteStyle && 'max-shell:sr-only')}>
            손가락으로 쓰기
          </span>
          <span
            aria-hidden
            className={cn(
              'relative inline-block h-5 w-9 rounded-full transition-colors',
              fingerWrite ? 'bg-odok-acc' : 'bg-gray-5'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 size-4 rounded-full bg-white transition-all',
                fingerWrite ? 'left-[1.125rem]' : 'left-0.5'
              )}
            />
          </span>
        </Button>
      </>
    )}
  </div>
);
