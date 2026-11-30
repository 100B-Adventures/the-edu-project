'use client';

import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

export type FeedFilter = 'ALL' | 'CONCEPT' | 'SOLUTION' | 'VIDEO' | 'ARTICLE';

const FEED_FILTERS = [
  { id: 'ALL', label: '전체' },
  { id: 'CONCEPT', label: '개념노트' },
  { id: 'SOLUTION', label: '풀이노트' },
  { id: 'VIDEO', label: '영상' },
  { id: 'ARTICLE', label: '글' },
];

/** 칩 5개. 시안은 4개(전체·개념노트·풀이노트·영상)이고 "글" 은 dev 가 가진 글 목록을 잃지 않으려는 보강(FDD X13). */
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
