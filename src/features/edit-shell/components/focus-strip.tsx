'use client';

import { Button } from '@/shared/components/ui/button';
import { Maximize2, Minimize2 } from 'lucide-react';

/** 집중 모드의 위 띠(시안 _notekit.js NKFocus `.nk-strip`): 제목 · 남은 시간(1024 이상) · 전체 화면 · 집중 끄기. */
export const FocusStrip = ({
  title,
  onSubSlot,
  onFull,
  onOff,
}: {
  title: string;
  /** 남은 시간 글이 들어올 자리(타이머가 포털로 채운다). */
  onSubSlot: (node: HTMLElement | null) => void;
  onFull: () => void;
  onOff: () => void;
}) => (
  <div
    role="toolbar"
    aria-label="집중 중"
    data-testid="focus-strip"
    data-ink-top-bar=""
    className="border-line-line1 shadow-odok-2 gap-inline-gap shell:h-10 fixed top-2 left-1/2 z-(--z-layer-dialog) flex h-12 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center rounded-full border bg-white/95 pr-1.5 pl-3.5"
  >
    <b className="font-body2-heading text-text-main truncate">{title}</b>
    <small
      ref={onSubSlot}
      data-testid="focus-strip-sub"
      className="font-caption-heading text-gray-8 numeric-tabular max-shell:hidden whitespace-nowrap"
    />
    <Button
      type="button"
      variant="unstyled"
      size="none"
      aria-label="전체 화면"
      data-testid="focus-strip-full"
      onClick={onFull}
      className="border-line-line1 font-caption-heading text-gray-9 min-h-touch-min min-w-touch-min shell:min-h-8 shell:min-w-0 flex shrink-0 items-center justify-center gap-1.5 rounded-full border bg-white px-2.5"
    >
      <Maximize2
        size={16}
        aria-hidden
      />
      <span className="max-shell:hidden">전체 화면</span>
    </Button>
    <Button
      type="button"
      variant="unstyled"
      size="none"
      data-testid="focus-off"
      onClick={onOff}
      className="bg-gray-12 font-caption-heading min-h-touch-min shell:min-h-8 flex shrink-0 items-center gap-1.5 rounded-full px-3 whitespace-nowrap text-white"
    >
      <Minimize2
        size={16}
        aria-hidden
      />
      집중 끄기
    </Button>
  </div>
);
