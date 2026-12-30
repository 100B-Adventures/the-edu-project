'use client';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { RefreshCw, WifiOff } from 'lucide-react';

/**
 * 못 불러온 자리에 놓는 카드(시안 _edge.js `.ed-card`): 아이콘 왼쪽 · 제목과 한 줄 설명 · '다시' 단추 오른쪽.
 * 1023 이하(또는 칸이 좁으면) 단추가 아래 줄로 내려가 폭을 채운다. 비어 있는 칸(그림·카드 자리)은 점선이다.
 */
export const EdgeCard = ({
  title,
  sub,
  onRetry,
  dashed = false,
  testId,
  className,
}: {
  title: string;
  sub: string;
  onRetry: () => void;
  dashed?: boolean;
  testId?: string;
  /** 좁은 칸에 놓을 때의 배치 덧붙임 */
  className?: string;
}) => (
  <div
    role="status"
    data-testid={testId}
    className={cn(
      'border-line-line2 rounded-card flex flex-wrap items-center gap-3.5 border bg-white px-4 py-3.5 text-left',
      dashed && 'border-dashed',
      className
    )}
  >
    <WifiOff
      size={24}
      aria-hidden
      className="text-orange-9 shrink-0"
    />
    <span className="flex min-w-40 flex-1 flex-col">
      <b className="font-body2-heading text-text-main">{title}</b>
      <span className="font-caption-normal text-gray-9">{sub}</span>
    </span>
    <Button
      type="button"
      variant="outlined"
      className="max-shell:w-full shrink-0 gap-1.5"
      onClick={onRetry}
    >
      <RefreshCw
        size={16}
        aria-hidden
      />
      다시
    </Button>
  </div>
);
