'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

/** 시안 3.1.9 pub.feed 과목 칩 줄(전체·공통수학1·공통수학2·대수·미적분I·확률과 통계). */
export const SUBJECT_CHIPS = [
  '전체',
  '공통수학1',
  '공통수학2',
  '대수',
  '미적분I',
  '확률과 통계',
] as const;

/** 시안 3.1.9 pub.feed 단원 칩 줄. 첫 칸이 전체. */
export const UNIT_CHIPS = [
  '전체 단원',
  '함수의 극한',
  '미분계수',
  '도함수',
  '도함수의 활용',
] as const;

/** 누름 영역은 44px, 보이는 회색 칩은 시안처럼 36px. */
const CHIP =
  'px-button-chip-x rounded-pill font-caption-heading inline-flex h-9 items-center';

const ChipRow = ({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly string[];
  value: string;
  onChange: (next: string) => void;
}) => (
  <div
    role="group"
    aria-label={label}
    className="gap-inline-gap flex overflow-x-auto"
  >
    {items.map((item) => (
      <Button
        variant="unstyled"
        size="none"
        key={item}
        type="button"
        aria-pressed={item === value}
        onClick={() => onChange(item)}
        className="min-h-touch-min inline-flex shrink-0 items-center"
      >
        <span
          className={cn(
            CHIP,
            item === value ? 'bg-gray-12 text-white' : 'bg-gray-2 text-gray-11'
          )}
        >
          {item}
        </span>
      </Button>
    ))}
  </div>
);

/**
 * 시안 3.1.9 pub.feed 의 과목 · 단원 칩 두 줄(AC-55d). 시안 정의는 "바뀌는 것 없음"이라
 * 고른 칩이 강조만 되고 목록은 거르지 않는다(공개 노트에 과목·단원 값이 아직 없다).
 */
export const SubjectUnitChips = () => {
  const [subject, setSubject] = useState<string>(SUBJECT_CHIPS[0]);
  const [unit, setUnit] = useState<string>(UNIT_CHIPS[0]);
  return (
    <div
      data-testid="feed-subject-unit-chips"
      className="gap-content-gap flex flex-col"
    >
      <ChipRow
        label="과목"
        items={SUBJECT_CHIPS}
        value={subject}
        onChange={setSubject}
      />
      <ChipRow
        label="단원"
        items={UNIT_CHIPS}
        value={unit}
        onChange={setUnit}
      />
    </div>
  );
};
