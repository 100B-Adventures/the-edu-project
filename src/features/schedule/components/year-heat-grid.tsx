'use client';

import type { YearEvent } from '@/features/schedule/api/schedule-api';
import { cn } from '@/shared/lib';

import {
  ACADEMIC_MONTHS,
  DAYS_PER_ROW,
  dayRulerLabel,
  monthCells,
} from '../model/year-grid';

/** 시안 .ev-m(모의고사) · .ev-x(시험) · .ev-s(수능). 종류가 더 있으면 회색 계열로 둔다. */
const EVENT_TONE: Record<YearEvent['kind'], string> = {
  EXAM: 'bg-gray-12',
  MOCK: 'bg-ai-mark',
  CSAT: 'bg-odok-acc',
  GOAL: 'bg-orange-5',
  ETC: 'bg-gray-9',
};

const ROW = 'grid grid-cols-[2.5rem_minmax(0,1fr)] items-center';
const CELLS = 'grid grid-cols-[repeat(31,minmax(0,1fr))] gap-0.5';

type YearHeatGridProps = {
  start: number;
  today: string;
  band: { startsOn: string; endsOn: string } | null;
  events: readonly YearEvent[];
  selectedId: number | null;
  onSelect: (id: number) => void;
};

type DayHit = { event: YearEvent; first: boolean };

/** 날짜 → 그 날을 덮는 일정 전부(같은 날·겹치는 기간 포함). 여러 날 일정은 끝날까지 같은 색으로 칠하고 이름은 첫 날에만 단다. */
const indexEvents = (events: readonly YearEvent[]) => {
  const byDate = new Map<string, DayHit[]>();
  for (const event of events) {
    const last =
      event.endsOn && event.endsOn > event.startsOn
        ? event.endsOn
        : event.startsOn;
    const cursor = new Date(`${event.startsOn}T00:00:00Z`);
    for (let guard = 0; guard < 370; guard += 1) {
      const date = cursor.toISOString().slice(0, 10);
      if (date > last) break;
      const list = byDate.get(date) ?? [];
      list.push({ event, first: date === event.startsOn });
      byDate.set(date, list);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return byDate;
};

/** 같은 날 일정이 여럿이면 칸을 누를 때마다 다음 일정으로 넘어가며 고른다(전부 닿는다). 하나면 그 일정. */
export const nextEventId = (
  hits: readonly DayHit[],
  selectedId: number | null
) => {
  const index = hits.findIndex((item) => item.event.id === selectedId);
  return hits[(index + 1) % hits.length]?.event.id ?? selectedId ?? 0;
};

/** 시안 today.html `.yr`: 3월부터 2월까지 달마다 한 줄, 하루가 한 칸인 히트맵. 좁은 화면은 가로로 민다. */
export const YearHeatGrid = ({
  start,
  today,
  band,
  events,
  selectedId,
  onSelect,
}: YearHeatGridProps) => {
  const byDate = indexEvents(events);
  const todayMonth = Number(today.slice(5, 7));
  return (
    <div
      className="border-line-line1 rounded-section p-card-pad overflow-x-auto border bg-white"
      data-testid="year-strip"
    >
      <div className="max-shell:min-w-140">
        <div className="mb-3 flex items-center">
          <b className="font-body1-heading text-text-main">
            {start} · {start + 1} 학년도
          </b>
          <span className="font-label-heading text-odok-acc ml-auto">
            오늘 {todayMonth}/{Number(today.slice(8, 10))}
          </span>
        </div>
        <div
          className={ROW}
          aria-hidden="true"
        >
          <span />
          <div className={cn(CELLS, 'text-center')}>
            {Array.from({ length: DAYS_PER_ROW }, (_, index) => (
              <i
                key={index}
                className="font-caption-heading text-gray-9 not-italic"
              >
                {dayRulerLabel(index + 1)}
              </i>
            ))}
          </div>
        </div>
        <ol>
          {ACADEMIC_MONTHS.map((month) => {
            const current = month === todayMonth;
            const cells = monthCells(start, month, today, band);
            return (
              <li
                key={month}
                data-testid="year-month-row"
                data-current-month={current ? 'true' : 'false'}
                className={cn(ROW, 'mt-1')}
              >
                <b
                  className={cn(
                    'font-label-heading',
                    current ? 'text-odok-acc' : 'text-gray-10'
                  )}
                >
                  {month}월
                </b>
                <div className={CELLS}>
                  {cells.map((cell) => {
                    const hits = byDate.get(cell.date);
                    const hit = hits?.[0];
                    const tone = cn(
                      'relative h-5.5 rounded-sm',
                      cell.inBand
                        ? 'bg-orange-3'
                        : cell.past
                          ? 'bg-gray-3'
                          : 'bg-gray-2',
                      hit && EVENT_TONE[hit.event.kind],
                      cell.today && 'outline-gray-12 z-10 outline-2',
                      hits?.some((item) => item.event.id === selectedId) &&
                        'outline-odok-acc z-10 outline-2'
                    );
                    const titles = hits?.map((item) => item.event.title) ?? [];
                    const label = hits?.some((item) => item.first) ? (
                      <em className="font-caption-heading border-line-line1 text-text-main absolute bottom-full left-1/2 z-20 max-w-24 -translate-x-1/2 truncate rounded-sm border bg-white px-1 not-italic">
                        {titles[0]}
                        {titles.length > 1 ? ` 외 ${titles.length - 1}` : ''}
                      </em>
                    ) : null;
                    if (!hit || !hits)
                      return (
                        <i
                          key={cell.day}
                          className={tone}
                        />
                      );
                    return (
                      <button
                        key={cell.day}
                        type="button"
                        aria-label={`${titles.join(', ')} ${cell.date.slice(5).replace('-', '/')}`}
                        aria-pressed={hits.some(
                          (item) => item.event.id === selectedId
                        )}
                        onClick={() => onSelect(nextEventId(hits, selectedId))}
                        // 칸은 22px 라 눈에 보이는 크기는 두고, 눌리는 영역만 44px 이상으로 넓힌다.
                        className={cn(
                          tone,
                          'cursor-pointer before:absolute before:-inset-3 before:content-[""]'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                  {Array.from(
                    { length: DAYS_PER_ROW - cells.length },
                    (_, index) => (
                      <i key={`na-${index}`} />
                    )
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};
