'use client';

import { Button } from '@/shared/components/ui/button';

/** 머리줄의 쪽 칩("1 / 3쪽"). 누르면 쪽 목록이 열린다. 노트 상세·노트 쓰기가 같이 쓴다. */
export const NotePageChip = ({
  index,
  total,
  open,
  onToggle,
  className = '',
}: {
  index: number;
  total: number;
  open?: boolean;
  onToggle?: () => void;
  className?: string;
}) => (
  <Button
    type="button"
    variant="unstyled"
    data-testid="note-page-list-toggle"
    aria-label="쪽 목록"
    aria-expanded={open ?? false}
    disabled={!onToggle}
    onClick={onToggle}
    className={`border-line-line1 min-h-touch-min max-shell:min-h-9 max-shell:px-2.5 flex items-center gap-2 rounded-full border bg-white px-4 text-[0.8125rem] font-extrabold ${className}`}
  >
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-4.5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
    >
      <rect
        x="7"
        y="3"
        width="13"
        height="16"
        rx="1.5"
      />
      <path d="M4 7v12.5A1.5 1.5 0 0 0 5.5 21H16" />
    </svg>
    {index + 1} / {total}쪽
  </Button>
);
