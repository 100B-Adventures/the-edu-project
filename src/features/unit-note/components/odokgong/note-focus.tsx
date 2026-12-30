'use client';

import { Button } from '@/shared/components/ui/button';
import { Files, Focus, Maximize2, Minimize2 } from 'lucide-react';

/** 머리줄 '집중' 단추(1280 미만은 아이콘만, 44×44). */
export const NoteFocusToggle = ({ onFocus }: { onFocus: () => void }) => (
  <Button
    type="button"
    variant="outlined"
    size="compact"
    aria-label="집중"
    data-testid="note-focus-toggle"
    onClick={onFocus}
    className="border-line-line1 max-shell:size-9 max-shell:min-h-0 max-shell:min-w-0 size-11 shrink-0 rounded-full bg-white p-0"
  >
    <Focus
      size={16}
      aria-hidden="true"
    />
    <span className="sr-only">집중</span>
  </Button>
);

/** 띠 안 흰 알약 단추(시안 _notekit.css .nk-x). 1023 이하는 아이콘만, 44×44. */
const stripButton =
  'border-line-line1 text-text-main max-shell:h-11 max-shell:min-w-11 inline-flex h-8 items-center justify-center gap-1.5 rounded-full border bg-white px-2.5 text-[0.8125rem] font-extrabold whitespace-nowrap';

/** 집중 중 위 가운데 얇은 줄(시안 .nk-strip): 노트 이름 · 쪽 목록 · 전체 화면 · 집중 끄기. */
export const NoteFocusBar = ({
  title,
  index,
  total,
  onPages,
  onFull,
  onExit,
}: {
  title: string;
  index: number;
  total: number;
  /** 쪽 목록을 연다·닫는다. */
  onPages: () => void;
  onFull: () => void;
  onExit: () => void;
}) => (
  <div
    data-testid="note-focus-bar"
    data-ink-top-bar=""
    className="border-line-line1 shadow-odok-2 max-shell:h-12 fixed top-2 left-1/2 z-(--z-layer-chrome) flex h-10 max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full border bg-white pr-1.5 pl-3.5"
  >
    <b className="max-w-[42vw] truncate text-sm font-extrabold">{title}</b>
    <Button
      type="button"
      variant="unstyled"
      aria-label="쪽 목록"
      data-testid="note-focus-bar-pages"
      onClick={onPages}
      className={stripButton}
    >
      <Files
        size={16}
        aria-hidden="true"
      />
      <span className="max-shell:sr-only">
        {index + 1} / {total}쪽
      </span>
    </Button>
    <Button
      type="button"
      variant="unstyled"
      aria-label="전체 화면"
      data-testid="note-focus-bar-full"
      onClick={onFull}
      className={stripButton}
    >
      <Maximize2
        size={16}
        aria-hidden="true"
      />
      <span className="max-shell:sr-only">전체 화면</span>
    </Button>
    <Button
      type="button"
      variant="unstyled"
      data-testid="note-focus-exit"
      onClick={onExit}
      className="bg-text-main max-shell:h-11 max-shell:px-3.5 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-extrabold whitespace-nowrap text-white"
    >
      <Minimize2
        size={16}
        aria-hidden="true"
      />
      집중 끄기
    </Button>
  </div>
);
