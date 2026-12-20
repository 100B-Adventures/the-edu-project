'use client';

import type { YearEvent } from '@/features/schedule/api/schedule-api';
import { cn } from '@/shared/lib';

import { ACADEMIC_MONTHS } from '../model/year-grid';

type YearPlanBoardProps = {
  start: number;
  today: string;
  band: { startsOn: string; endsOn: string } | null;
  events: readonly YearEvent[];
};

const COLS = 'grid grid-cols-[repeat(12,minmax(0,1fr))] gap-1';

/** 날짜 → 학년도 줄(0~11) 칸 번호. 학년도 밖은 양 끝으로 붙인다. */
const columnOf = (start: number, date: string): number => {
  const first = `${start}-03-01`;
  const last = `${start + 1}-02-28`;
  if (date < first) return 0;
  if (date > last) return 11;
  return ACADEMIC_MONTHS.indexOf(
    Number(date.slice(5, 7)) as (typeof ACADEMIC_MONTHS)[number]
  );
};

const LANE_LABEL = 'font-caption-heading text-gray-8';

/**
 * 시안 plan.html 연간(view=year): 월 칩 줄 + 막대 줄 셋(내 연간 계획 · 오독공 58일 · 학원·인강) + 달마다 시험 칩 열.
 * 서버에 값이 없는 두 줄은 이름과 빈 상태만 둔다.
 *   내 연간 계획 = 학생이 한 해 계획 구간(기간·제목)을 적는 필드가 서버에 없다(필요: student_year_plan {startsOn, endsOn, title}).
 *   학원·인강 = 학원·인강 반복 일정(요일·기간)을 연 단위로 주는 필드가 없다(필요: academy_recurrence {weekdays, startsOn, endsOn, title}).
 */
export const YearPlanBoard = ({
  start,
  today,
  band,
  events,
}: YearPlanBoardProps) => {
  const todayMonth = Number(today.slice(5, 7));
  const bandFrom = band ? columnOf(start, band.startsOn) : 0;
  const bandTo = band ? columnOf(start, band.endsOn) : 0;
  return (
    <div
      className="border-line-line1 rounded-section p-card-pad overflow-x-auto border bg-white"
      data-testid="year-plan-board"
    >
      <div className="max-shell:min-w-210 gap-inline-gap flex flex-col">
        <ol className={COLS}>
          {ACADEMIC_MONTHS.map((month) => (
            <li
              key={month}
              data-current-month={month === todayMonth ? 'true' : 'false'}
              className={cn(
                'font-body2-heading rounded-lg py-1.5 text-center',
                month === todayMonth
                  ? 'bg-orange-1 text-odok-acc'
                  : 'text-gray-11'
              )}
            >
              {month}월
            </li>
          ))}
        </ol>
        <div className="gap-content-gap flex flex-col">
          <div data-testid="year-lane-plan">
            <span className={LANE_LABEL}>내 연간 계획</span>
            <p className="border-line-line1 font-caption-normal text-gray-8 mt-1 rounded-lg border border-dashed px-3 py-2">
              아직 한 해 계획이 없어요
            </p>
          </div>
          <div data-testid="year-lane-program">
            <span className={LANE_LABEL}>오독공 58일</span>
            <div className={cn(COLS, 'mt-1')}>
              {band ? (
                <span
                  className="bg-odok-acc font-caption-heading flex h-8 items-center overflow-hidden rounded-lg px-2.5 whitespace-nowrap text-white"
                  style={{ gridColumn: `${bandFrom + 1} / ${bandTo + 2}` }}
                >
                  {band.startsOn.slice(5).replace('-', '/')} ~{' '}
                  {band.endsOn.slice(5).replace('-', '/')}
                </span>
              ) : (
                <p className="font-caption-normal text-gray-8 col-span-full px-1">
                  58일 프로그램을 받으면 여기에 기간이 떠요
                </p>
              )}
            </div>
          </div>
          <div data-testid="year-lane-academy">
            <span className={LANE_LABEL}>학원·인강</span>
            <p className="bg-gray-2 font-caption-normal text-gray-9 mt-1 rounded-lg px-3 py-2">
              학원·인강 일정은 아직 연간으로 받아오지 않아요
            </p>
          </div>
        </div>
        <ol
          className={COLS}
          data-testid="year-exam-columns"
        >
          {ACADEMIC_MONTHS.map((month, index) => (
            <li
              key={month}
              className="border-gray-3 gap-1 grid min-h-24 content-start border-l border-dashed px-0.5"
            >
              {events
                .filter((event) => columnOf(start, event.startsOn) === index)
                .map((event) => (
                  <span
                    key={event.id}
                    className={cn(
                      'font-caption-heading rounded-md px-1.5 py-1 leading-snug',
                      event.kind === 'EXAM'
                        ? 'border-gray-12 text-gray-12 border-[1.5px] bg-white'
                        : 'bg-gray-12 text-white'
                    )}
                  >
                    {event.title}
                    <small className="font-caption-normal block opacity-80">
                      {event.startsOn.slice(5).replace('-', '/')}
                    </small>
                  </span>
                ))}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};

