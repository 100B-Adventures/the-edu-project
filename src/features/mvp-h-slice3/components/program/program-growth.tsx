import { useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import {
  PROGRAM_TOTAL_DAYS,
  formatMonthDay,
  isDayDone,
  nodeState,
} from '../../model/program-progress';
import type { Program, ProgramDay, ProgramStats } from '../../model/types';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

const CELL_CLASS = {
  done: 'border-orange-10 bg-orange-10',
  fill: 'border-orange-10 bg-orange-10',
  today: 'border-text-main border-2 bg-white',
  miss: 'border-gray-5 border-dashed bg-transparent',
  future: 'border-gray-3 border-dashed bg-transparent',
} as const;

const STAT_LABELS: Array<[keyof ProgramStats, string]> = [
  ['solved', '푼 문제'],
  ['notes', '쓴 노트'],
  ['pins', '받은 핀'],
];

const StatTiles = ({
  stats,
  testId,
}: {
  stats: ProgramStats | null | undefined;
  testId: string;
}) => (
  <div
    data-testid={testId}
    className="gap-content-gap grid grid-cols-3"
  >
    {STAT_LABELS.map(([key, label]) => (
      <div
        key={key}
        className="border-gray-3 rounded-card border px-3 py-2"
      >
        <small className="font-caption-heading text-gray-9 block">
          {label}
        </small>
        <b className="font-headline2-heading text-text-main">
          {stats ? stats[key] : '–'}
        </b>
      </div>
    ))}
  </div>
);

/** 58일 성장: 7열 격자 58칸, 합계 3타일, 누른 날의 상세(시안 .grow). 값은 응답에 있을 때만, 없으면 "–". */
export const ProgramGrowth = ({
  program,
  days,
  visibleOnMobile,
}: {
  program: Program | null;
  days: ProgramDay[];
  visibleOnMobile: boolean;
}) => {
  const [picked, setPicked] = useState<number | null>(null);
  const total = program?.totalDays || PROGRAM_TOTAL_DAYS;
  const cells = Array.from({ length: total }, (_, index) => {
    const day = days.find((item) => item.dayNo === index + 1);
    return {
      dayNo: index + 1,
      state: day
        ? nodeState(day, program?.currentDay ?? 0)
        : ('future' as const),
    };
  });
  const pickedDay = days.find((day) => day.dayNo === picked);
  const done = days.filter(isDayDone).length;
  const missed = days.filter((day) => day.status === 'MISSED').length;
  return (
    <section
      aria-label="58일 성장"
      data-testid="p58-growth"
      className={cn(
        'border-gray-3 rounded-card p-card-pad gap-block-gap flex-col border bg-white',
        visibleOnMobile ? 'flex' : 'max-shell:hidden shell:flex'
      )}
    >
      <h3 className="font-body1-heading text-text-main">58일 성장</h3>
      <StatTiles
        stats={program?.stats}
        testId="p58-growth-stats"
      />
      <div
        data-testid="p58-growth-grid"
        className="grid grid-cols-7 gap-1.5"
        role="list"
        aria-label="58일 격자"
      >
        {WEEKDAYS.map((weekday) => (
          <b
            key={weekday}
            aria-hidden
            className="font-caption-heading text-gray-9 text-center"
          >
            {weekday}
          </b>
        ))}
        {cells.map((cell) => (
          <div
            key={cell.dayNo}
            role="listitem"
            data-state={cell.state}
          >
            <Button
              variant="unstyled"
              aria-pressed={picked === cell.dayNo}
              aria-label={`${cell.dayNo}일째 ${
                cell.state === 'done' || cell.state === 'fill'
                  ? '했음'
                  : cell.state === 'miss'
                    ? '못 한 날'
                    : cell.state === 'today'
                      ? '오늘'
                      : '앞으로'
              }`}
              onClick={() =>
                setPicked((now) => (now === cell.dayNo ? null : cell.dayNo))
              }
              className={cn(
                'aspect-video w-full rounded-md border',
                CELL_CLASS[cell.state],
                picked === cell.dayNo && 'outline-orange-11 outline-3'
              )}
            />
          </div>
        ))}
      </div>
      {pickedDay && (
        <div
          data-testid="p58-growth-detail"
          className="gap-content-gap flex flex-col"
        >
          <p className="font-body2-heading text-text-main">
            {pickedDay.dayNo}일째
            {formatMonthDay(pickedDay.date) &&
              ` · ${formatMonthDay(pickedDay.date)}`}
          </p>
          <StatTiles
            stats={pickedDay.dayStats}
            testId="p58-growth-detail-stats"
          />
          <div className="gap-content-gap grid grid-cols-2">
            {[0, 1].map((slot) => {
              const photo = pickedDay.dayNotePhotos?.[slot];
              return (
                <div
                  key={slot}
                  data-testid={`p58-growth-photo-${slot}`}
                  className="border-gray-3 bg-gray-1 aspect-4/3 overflow-hidden rounded-md border"
                >
                  {photo && (
                    // eslint-disable-next-line @next/next/no-img-element -- 서버가 준 썸네일 URL
                    <img
                      src={photo.url}
                      alt={photo.alt ?? `${pickedDay.dayNo}일째 노트`}
                      className="size-full object-cover"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <p
        data-testid="p58-growth-summary"
        className="font-caption-heading text-gray-9"
      >
        끝낸 날 {done} · 못 한 날 {missed} · 버퍼 쿠폰{' '}
        {program?.bufferCoupons ?? 0}장
      </p>
    </section>
  );
};
