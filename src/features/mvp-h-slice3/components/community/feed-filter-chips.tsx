'use client';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

export type FeedFilter = 'ALL' | 'CONCEPT' | 'SOLUTION';

const FEED_FILTERS = [
  { id: 'ALL', label: '전체' },
  { id: 'CONCEPT', label: '개념노트' },
  { id: 'SOLUTION', label: '풀이노트' },
] as const;

/**
 * 노트 탭 안의 칩 3개(전체·개념노트·풀이노트). 영상·글은 위 탭 칸이 맡는다(시안 3.1.9 .ctab).
 * 시안: 연한 바탕 띠 안에서 고른 칸이 흰 알약이다(주황 아님). 공용 SegmentedTabs 는 건드리지 않고 이 화면에서만 모양을 준다.
 */
export const FeedFilterChips = ({
  value,
  onChange,
}: {
  value: FeedFilter;
  onChange: (value: FeedFilter) => void;
}) => (
  <div
    role="tablist"
    aria-label="글 종류"
    className="bg-gray-2 rounded-pill flex w-full gap-1 p-1 sm:w-fit"
  >
    {FEED_FILTERS.map(({ id, label }) => {
      const active = id === value;
      return (
        <Button
          key={id}
          type="button"
          variant="unstyled"
          size="none"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(id)}
          className={cn(
            'min-h-touch-min font-body2-heading rounded-pill inline-flex flex-1 items-center justify-center px-5 whitespace-nowrap transition-colors duration-100 sm:flex-none',
            active ? 'text-gray-12 bg-white shadow-sm' : 'text-gray-9'
          )}
        >
          {label}
        </Button>
      );
    })}
  </div>
);
