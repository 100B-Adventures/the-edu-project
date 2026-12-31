'use client';

import { useState } from 'react';

import type { SolutionPin } from '@/entities/solution-note';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

const FIRST = 5;

/** 풀이 아래 핀 목록(N14): 핀 4개 이상이거나 풀이 그림이 없을 때. */
export const SolutionPinList = ({
  pins,
  numbers,
  onPick,
}: {
  pins: SolutionPin[];
  numbers: Map<number, number>;
  /** 없으면(그림이 없을 때) 본문을 전부 펼쳐 보인다. */
  onPick?: (id: number) => void;
}) => {
  const [all, setAll] = useState(false);
  const rows = all || !onPick ? pins : pins.slice(0, FIRST);
  return (
    <div
      data-testid="solution-pin-list"
      className="border-line-line1 rounded-card mt-6 border bg-white px-3 py-2"
    >
      <h3 className="font-body2-heading text-text-main px-1 py-2">
        핀 {pins.length}개
      </h3>
      <ul>
        {rows.map((pin) => {
          const line = (
            <>
              <em
                className={cn(
                  'font-caption-heading flex size-6 shrink-0 items-center justify-center rounded-full text-white not-italic',
                  pin.authorKind === 'AI' ? 'bg-ai-mark' : 'bg-orange-9',
                  pin.status === 'RESOLVED' && 'opacity-40'
                )}
              >
                {numbers.get(pin.id) ?? 'AI'}
              </em>
              <span
                className={cn(
                  'font-body2-normal text-text-main min-w-0 break-words',
                  onPick && 'line-clamp-2'
                )}
              >
                {pin.body}
              </span>
            </>
          );
          const rowClass =
            'border-line-line1 min-h-touch-min flex w-full items-center gap-3 border-t px-1 py-2 text-left';
          return (
            <li key={pin.id}>
              {onPick ? (
                <Button
                  type="button"
                  variant="unstyled"
                  size="none"
                  onClick={() => onPick(pin.id)}
                  className={rowClass}
                >
                  {line}
                </Button>
              ) : (
                <div className={rowClass}>{line}</div>
              )}
            </li>
          );
        })}
      </ul>
      {onPick && pins.length > FIRST && !all && (
        <Button
          type="button"
          variant="unstyled"
          size="none"
          onClick={() => setAll(true)}
          className="border-line-line1 min-h-touch-min font-body2-heading text-gray-10 w-full border-t"
        >
          핀 {pins.length}개 모두 보기
        </Button>
      )}
    </div>
  );
};
