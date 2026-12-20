'use client';

import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useSlice3Resource } from '@/features/mvp-h-slice3/hooks/use-slice3-resource';
import { cn } from '@/shared/lib';

type ProgramRingProps = { day: number; total: number };

/**
 * 머리 카드 58칸 진행 고리(화면 정의서 day.room 값 표 "진행 고리", 시안 day-room.html `ring()`).
 * 칸 수·채움은 데이터(day, total)로 그린다. 12시에서 시계 방향, 오늘 칸은 3px 길고 굵다.
 */
export const ProgramRing = ({ day, total }: ProgramRingProps) => {
  const lines = Array.from({ length: total }, (_, index) => ({
    index,
    on: index < day,
    now: index === day - 1,
  }));
  return (
    <div
      role="img"
      aria-label={`${total}일 중 ${day}일차`}
      data-testid="program-ring"
      data-day={day}
      data-total={total}
      className="tablet:size-33 relative flex size-20.5 flex-col items-center justify-center text-center"
    >
      <svg
        viewBox="0 0 120 120"
        aria-hidden
        className="absolute inset-0 size-full"
      >
        {lines.map(({ index, on, now }) => (
          <line
            key={index}
            x1="60"
            y1={now ? 3 : 6}
            x2="60"
            y2="17"
            transform={`rotate(${((index * 360) / total).toFixed(2)} 60 60)`}
            strokeWidth={now ? 4 : 3.2}
            strokeLinecap="round"
            className={cn(on ? 'stroke-orange-9' : 'stroke-gray-3')}
          />
        ))}
      </svg>
      <b className="font-headline2-heading text-text-main tablet:text-4xl relative leading-none">
        {day}
        <small className="font-label-heading tablet:text-(length:--type-label-size) ml-px">
          일차
        </small>
      </b>
      <span className="font-caption-heading text-gray-9 tablet:mt-1 relative mt-0.5">
        {day >= total ? '마지막 날' : `${total}일 중`}
      </span>
    </div>
  );
};

/** 58일 방(PROGRAM_58)의 머리 카드에만 둔다. 프로그램을 못 불러오면 고리 자리를 그리지 않는다. */
export const ProgramRingSlot = () => {
  const { data } = useSlice3Resource(slice3Repository.programOrNull);
  if (!data || data.currentDay <= 0 || data.totalDays <= 0) return null;
  return (
    <ProgramRing
      day={Math.min(data.currentDay, data.totalDays)}
      total={data.totalDays}
    />
  );
};
