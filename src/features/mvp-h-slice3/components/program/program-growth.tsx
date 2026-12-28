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

/** 끝낸 날은 그날 푼 문제·쓴 노트·받은 핀 합으로 4단계 주황(시안 .hm l1~l4). 값이 없으면 3단계. */
const HEAT_CLASS = [
  'p58-heat-1',
  'p58-heat-2',
  'p58-heat-3',
  'p58-heat-4',
] as const;

export const heatLevel = (stats: ProgramStats | null | undefined): number => {
  if (!stats) return 2;
  const sum = stats.solved + stats.notes + stats.pins;
  return sum >= 12 ? 3 : sum >= 6 ? 2 : sum >= 3 ? 1 : 0;
};

/** 그날 한 것이 남아 있는가(끝냈거나, 푼 문제·쓴 노트·받은 핀·노트 사진). */
const hasRecord = (day: ProgramDay) =>
  isDayDone(day) ||
  Object.values(day.dayStats ?? {}).some((value) => value > 0) ||
  Boolean(day.dayNotePhotos?.length);

const CELL_CLASS = {
  done: 'border-orange-8 bg-orange-8',
  fill: 'border-orange-8 bg-orange-8',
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
  /** undefined = 아직 안 골랐다(기록이 있는 가장 최근 날을 펼친다), null = 눌러서 닫았다. */
  const [choice, setPicked] = useState<number | null>();
  const total = program?.totalDays || PROGRAM_TOTAL_DAYS;
  const cells = Array.from({ length: total }, (_, index) => {
    const day = days.find((item) => item.dayNo === index + 1);
    return {
      dayNo: index + 1,
      stats: day?.dayStats,
      state: day
        ? nodeState(day, program?.currentDay ?? 0)
        : ('future' as const),
    };
  });
  // 아직 오지 않은 날은 기록이 와 있어도 '최근'으로 치지 않는다.
  const today = program?.currentDay || total;
  const latest = days
    .filter((day) => day.dayNo <= today && hasRecord(day))
    .map((day) => day.dayNo);
  const picked =
    choice === undefined
      ? latest.length
        ? Math.max(...latest)
        : null
      : choice;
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
              size="none"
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
                setPicked(picked === cell.dayNo ? null : cell.dayNo)
              }
              className={cn(
                'p58-heat-cell w-full rounded-md border',
                CELL_CLASS[cell.state],
                (cell.state === 'done' || cell.state === 'fill') &&
                  HEAT_CLASS[heatLevel(cell.stats)],
                picked === cell.dayNo && 'outline-orange-11 outline-3'
              )}
            />
          </div>
        ))}
      </div>
      <p
        aria-hidden
        className="font-caption-normal text-gray-9 gap-inline-gap flex items-center"
      >
        적게
        {HEAT_CLASS.map((cls) => (
          <i
            key={cls}
            className={cn('h-3 w-4 rounded-sm border', cls)}
          />
        ))}
        많이
      </p>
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
