'use client';

import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

export type FeedFilter = 'ALL' | 'CONCEPT' | 'SOLUTION';

const FEED_FILTERS = [
  { id: 'ALL', label: '전체' },
  { id: 'CONCEPT', label: '개념노트' },
  { id: 'SOLUTION', label: '풀이노트' },
];

/** 노트 탭 안의 칩 3개(전체·개념노트·풀이노트). 영상·글은 위 탭 칸이 맡는다(시안 3.1.9 .ctab). */
export const FeedFilterChips = ({
  value,
  onChange,
}: {
  value: FeedFilter;
  onChange: (value: FeedFilter) => void;
}) => (
  <SegmentedTabs
    ariaLabel="글 종류"
    items={FEED_FILTERS}
    value={value}
    onChange={(id) => onChange(id as FeedFilter)}
  />
);
