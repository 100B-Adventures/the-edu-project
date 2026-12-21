'use client';

import { Button } from '@/shared/components/ui/button';
import { Focus, Maximize2 } from 'lucide-react';

/** 머리줄 '집중' 단추(1280 미만은 아이콘만, 44×44). */
export const NoteFocusToggle = ({ onFocus }: { onFocus: () => void }) => (
  <Button
    type="button"
    variant="outlined"
    size="compact"
    aria-label="집중"
    data-testid="note-focus-toggle"
    onClick={onFocus}
    className="size-11 max-shell:size-9 max-shell:min-h-0 max-shell:min-w-0 shrink-0 rounded-full bg-white p-0"
  >
    <Focus
      size={16}
      aria-hidden="true"
    />
    <span className="sr-only">집중</span>
  </Button>
);

/** 집중 중 위 가운데 얇은 줄: 노트 이름 · 쪽 · 전체 화면 · 집중 끄기. */
export const NoteFocusBar = ({
  title,
  index,
  total,
  onFull,
  onExit,
}: {
  title: string;
  index: number;
  total: number;
  onFull: () => void;
  onExit: () => void;
}) => (
  <div
    data-testid="note-focus-bar"
    className="border-line-line1 shadow-odok-2 fixed top-2 left-1/2 z-(--z-layer-chrome) flex h-11 max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-3 rounded-full border bg-white px-4"
  >
    <b className="font-body2-heading max-w-48 truncate">{title}</b>
    <span className="font-body2-normal text-gray-9 whitespace-nowrap">
      {index + 1} / {total}쪽
    </span>
    <Button
      type="button"
      variant="unstyled"
      aria-label="전체 화면"
      data-testid="note-focus-bar-full"
      onClick={onFull}
      className="min-h-touch-min min-w-touch-min flex items-center justify-center"
    >
      <Maximize2
        size={16}
        aria-hidden="true"
      />
    </Button>
    <Button
      type="button"
      variant="unstyled"
      data-testid="note-focus-exit"
      onClick={onExit}
      className="font-body2-heading text-orange-11 min-h-touch-min whitespace-nowrap"
    >
      집중 끄기
    </Button>
  </div>
);
