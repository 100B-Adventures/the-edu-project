'use client';

import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';

export type BestKind = 'CONCEPT' | 'SOLUTION';

/** 구간 칩: 개념노트 n / 풀이노트 n. */
export const BestKindTabs = ({
  value,
  counts,
  onChange,
}: {
  value: BestKind;
  counts: Record<BestKind, number>;
  onChange: (kind: BestKind) => void;
}) => (
  <SegmentedTabs
    ariaLabel="노트 종류"
    value={value}
    items={[
      { id: 'CONCEPT', label: '개념노트', badge: counts.CONCEPT },
      { id: 'SOLUTION', label: '풀이노트', badge: counts.SOLUTION },
    ]}
    onChange={(id) => onChange(id as BestKind)}
  />
);
