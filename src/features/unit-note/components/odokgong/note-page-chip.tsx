'use client';

import { Button } from '@/shared/components/ui/button';
import { Files } from 'lucide-react';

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
    className={`font-body2-heading max-shell:font-label-heading border-line-line1 min-h-touch-min max-shell:min-h-9 gap-inline-gap-xs flex items-center rounded-full border bg-white px-3.5 max-shell:px-2.5 ${className}`}
  >
    <Files
      size={16}
      aria-hidden="true"
    />
    {index + 1} / {total}쪽
  </Button>
);
