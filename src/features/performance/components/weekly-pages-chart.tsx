import { useLayoutEffect, useRef } from 'react';

import { monthDayLabel } from '@/features/app-shell/model/format';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { cn } from '@/shared/lib';

import type { PeriodId } from './period-tabs';

export type WeekKind = {
  weekStart: string;
  label?: string;
  pages: number;
  blankSolves: number;
  reviews: number;
};
type Kinds = Pick<WeekKind, 'pages' | 'blankSolves' | 'reviews'>;

const OVERFLOW_WEEKS = 8;
const SCALE_MIN = 40;
const SEGMENTS = [
  { key: 'pages', label: '개념노트', color: 'bg-orange-9' },
  { key: 'blankSolves', label: '풀이', color: 'odok-bar-solve' },
  { key: 'reviews', label: '회독', color: 'odok-bar-review' },
] as const;
const sumOf = (k: Kinds) => k.pages + k.blankSolves + k.reviews;

const Bar = ({
  label,
  kinds,
  scale,
  current,
}: {
  label: string;
  kinds: Kinds;
  scale: number;
  current: boolean;
}) => (
  <div
    data-testid="perf-bar"
    className="gap-inline-gap-xs flex h-full shrink-0 grow-0 basis-14 flex-col items-center justify-end"
  >
    <div
      className="flex w-9 flex-col-reverse overflow-hidden rounded-t-lg rounded-b-sm"
      style={{ height: `${(sumOf(kinds) / scale) * 100}%` }}
    >
      {SEGMENTS.map((segment) => (
        <i
          key={segment.key}
          className={`${segment.color} block`}
          style={{ flex: kinds[segment.key] }}
        />
      ))}
    </div>
    <b className="font-caption-heading text-text-main numeric-tabular">
      {sumOf(kinds)}
    </b>
    <span
      className={
        current
          ? 'font-caption-normal text-orange-9'
          : 'font-caption-normal text-gray-9'
      }
    >
      {label}
    </span>
  </div>
);

/**
 * 시안 perf.html:83-87 `.wk2`·`.sbw`·`.sb`·`.lg3`·`.tot` — 주별 종류별 쌓기 막대(개념노트 → 백지 풀이 → 회독, 아래에서 위).
 * 값은 unit_note_page·blank_retry_session·wrong_answer_review 의 주별 집계다. 8주를 넘으면 가로로 넘겨 보고 알약을 단다(:86).
 * 전체는 합계 세 칸(:87). 월간은 시안에서 뺐다.
 */
export const WeeklyPagesChart = ({
  weeks,
  period,
  total,
}: {
  weeks: WeekKind[];
  period: PeriodId;
  total: Kinds;
}) => {
  const scale = Math.max(SCALE_MIN, ...weeks.map(sumOf));
  const over = weeks.length > OVERFLOW_WEEKS;
  // 1023 이하에서 넘치면 처음부터 이번 주(오른쪽 끝)가 보이게 한다.
  const narrow = useMediaQuery('(max-width: 1023.98px)');
  const scrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (element && narrow) element.scrollLeft = element.scrollWidth;
  }, [narrow, period, weeks.length]);
  return (
    <figure
      data-testid="perf-chart"
      className="border-line-line1 rounded-section p-card-pad relative border bg-white pb-3"
      aria-label={period === 'week' ? '주마다 쓴 쪽' : '지금까지 쓴 쪽'}
    >
      {period === 'week' && (
        <div
          ref={scrollRef}
          data-testid="perf-chart-scroll"
          className={cn(
            'shell:gap-4 flex h-55 items-end gap-2 overflow-x-auto pb-1',
            // 8주를 넘으면 양 끝이 옅어진다. 이번 주가 옅은 띠에 걸리지 않게 띠만큼 비운다.
            over && 'max-shell:pr-10'
          )}
          style={
            over
              ? {
                  maskImage:
                    'linear-gradient(90deg, transparent 0, #000 40px, #000 calc(100% - 40px), transparent)',
                }
              : undefined
          }
        >
          {weeks.map((week, index) => (
            <Bar
              key={week.weekStart}
              label={week.label ?? monthDayLabel(week.weekStart)}
              kinds={week}
              scale={scale}
              current={index === weeks.length - 1}
            />
          ))}
        </div>
      )}
      {period === 'total' && (
        <div className="gap-grid-gap shell:grid-cols-3 grid grid-cols-1">
          {SEGMENTS.map((segment) => (
            <div
              key={segment.key}
              className="border-line-line1 rounded-card p-card-pad border"
            >
              <span className="font-body2-heading text-gray-9 gap-inline-gap-xs flex items-center">
                <i className={`${segment.color} size-2.5 rounded-sm`} />
                {segment.label}
              </span>
              <b className="font-headline2-heading text-text-main numeric-tabular block">
                {total[segment.key]}
              </b>
            </div>
          ))}
        </div>
      )}
      {over && period === 'week' && (
        <span className="font-caption-heading text-orange-9 border-orange-4 rounded-pill absolute top-3.5 right-5 border bg-white px-2.5 py-0.5">
          8주 넘음 · 옆으로 넘겨 보기
        </span>
      )}
      <div className="gap-content-gap font-caption-normal text-gray-9 mt-2.5 flex">
        {SEGMENTS.map((segment) => (
          <span
            key={segment.key}
            className="gap-inline-gap-xs flex items-center"
          >
            <i className={`${segment.color} size-2.5 rounded-sm`} />
            {segment.label}
          </span>
        ))}
      </div>
    </figure>
  );
};
