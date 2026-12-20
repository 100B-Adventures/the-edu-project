'use client';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Library, PencilLine } from 'lucide-react';

export type BestKind = 'CONCEPT' | 'SOLUTION';

const KINDS = [
  { id: 'CONCEPT', label: '개념노트', Icon: Library },
  { id: 'SOLUTION', label: '풀이노트', Icon: PencilLine },
] as const;

/**
 * 구간 칩: 개념노트 n / 풀이노트 n.
 * 시안 t.tbest: 연한 바탕 알약 안에서 켜진 칸이 아이콘이 붙은 흰 알약이다. 공용 SegmentedTabs 는 건드리지 않고 이 화면에서만 모양을 준다.
 */
export const BestKindTabs = ({
  value,
  counts,
  onChange,
}: {
  value: BestKind;
  counts: Record<BestKind, number>;
  onChange: (kind: BestKind) => void;
}) => (
  <div
    role="tablist"
    aria-label="노트 종류"
    className="bg-gray-2 rounded-pill flex w-fit gap-1 p-1"
  >
    {KINDS.map(({ id, label, Icon }) => {
      const active = id === value;
      return (
        <Button
          key={id}
          type="button"
          variant="unstyled"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(id)}
          className={cn(
            'min-h-touch-min font-body2-heading rounded-pill inline-flex items-center gap-1.5 px-4 whitespace-nowrap transition-colors duration-100',
            active ? 'text-gray-12 bg-white shadow-sm' : 'text-gray-9'
          )}
        >
          <Icon
            aria-hidden
            className="size-4"
          />
          {label}
          {counts[id] ? (
            <span className="font-caption-heading numeric-tabular">
              {counts[id]}
            </span>
          ) : null}
        </Button>
      );
    })}
  </div>
);
