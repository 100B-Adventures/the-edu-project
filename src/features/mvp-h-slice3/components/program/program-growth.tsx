import { cn } from '@/shared/lib';

import {
  PROGRAM_TOTAL_DAYS,
  isDayDone,
  nodeState,
} from '../../model/program-progress';
import type { Program, ProgramDay } from '../../model/types';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

const CELL_CLASS = {
  done: 'border-orange-10 bg-orange-10',
  today: 'border-text-main border-2 bg-white',
  miss: 'border-gray-5 border-dashed bg-transparent',
  future: 'border-gray-3 border-dashed bg-transparent',
} as const;

/** 58일 성장: 7열 격자 58칸과 요약(시안 .grow). 푼 문제·쓴 노트·받은 핀 합계는 응답에 없어 완료·못 한 날·쿠폰으로 대신한다. */
export const ProgramGrowth = ({
  program,
  days,
  visibleOnMobile,
}: {
  program: Program | null;
  days: ProgramDay[];
  visibleOnMobile: boolean;
}) => {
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
      <div className="gap-content-gap grid grid-cols-3">
        {[
          ['푼 문제', '–'],
          ['쓴 노트', '–'],
          ['받은 핀', '–'],
        ].map(([label, value]) => (
          <div
            key={label}
            className="border-gray-3 rounded-card border px-3 py-2"
          >
            <small className="font-caption-heading text-gray-9 block">
              {label}
            </small>
            <b className="font-headline2-heading text-text-main">{value}</b>
          </div>
        ))}
      </div>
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
          <i
            key={cell.dayNo}
            role="listitem"
            data-state={cell.state}
            aria-label={`${cell.dayNo}일째 ${
              cell.state === 'done'
                ? '했음'
                : cell.state === 'miss'
                  ? '못 한 날'
                  : cell.state === 'today'
                    ? '오늘'
                    : '앞으로'
            }`}
            className={cn(
              'aspect-video rounded-md border',
              CELL_CLASS[cell.state]
            )}
          />
        ))}
      </div>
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
