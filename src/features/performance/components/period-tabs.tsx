'use client';

import { Button } from '@/shared/components/ui/button';

export type PeriodId = 'week' | 'month' | 'total';

const PERIODS: ReadonlyArray<{ id: PeriodId; label: string }> = [
  { id: 'week', label: '주간' },
  { id: 'month', label: '월간' },
  { id: 'total', label: '전체' },
];

/** 시안 perf.html:75-77 `.pm` — 선택 칸은 검정 바탕. 1024 미만에서는 제목 아래 왼쪽(:79). */
export const PeriodTabs = ({
  value,
  onChange,
}: {
  value: PeriodId;
  onChange: (id: PeriodId) => void;
}) => (
  <div
    role="tablist"
    aria-label="기간"
    className="gap-inline-gap-xs shell:ml-auto flex"
  >
    {PERIODS.map(({ id, label }) => (
      <Button
        key={id}
        role="tab"
        aria-selected={value === id}
        variant={value === id ? 'primary' : 'outlined'}
        size="small"
        onClick={() => onChange(id)}
        className={
          value === id ? 'bg-gray-12 border-gray-12 hover:bg-gray-12' : ''
        }
      >
        {label}
      </Button>
    ))}
  </div>
);
