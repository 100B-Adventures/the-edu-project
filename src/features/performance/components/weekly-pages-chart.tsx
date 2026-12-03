import { monthDayLabel } from '@/features/app-shell/model/format';

import type { PeriodId } from './period-tabs';

type WeekBar = { weekStart: string; pages: number };

const OVERFLOW_WEEKS = 8;
const SCALE_MIN = 40;

const Bar = ({
  label,
  pages,
  scale,
  current,
}: {
  label: string;
  pages: number;
  scale: number;
  current: boolean;
}) => (
  <div className="gap-inline-gap-xs flex h-full shrink-0 grow-0 basis-14 flex-col items-center justify-end">
    <div
      className="flex w-9 flex-col-reverse overflow-hidden rounded-t-lg rounded-b-sm"
      style={{ height: `${(pages / scale) * 100}%` }}
    >
      <i
        className="bg-orange-9 block"
        style={{ flex: Math.max(pages, 0) }}
      />
    </div>
    <b className="font-caption-heading text-text-main numeric-tabular">
      {pages}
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
 * 시안 perf.html:83-86 `.wk2`·`.sbw`·`.sb` — 주별 쌓기 막대. 값은 주마다 쓴 쪽 하나뿐이라 한 종류만 쌓는다.
 * 쉬어 간 주는 낮은 막대일 뿐이고 경고 표시가 없다(AC-47k). 8주를 넘으면 가로로 넘겨 보고 알약을 단다(:86).
 * 월간·전체는 시안 규칙대로 막대 한 개·합계 칸(:87)으로 바꾼다.
 */
export const WeeklyPagesChart = ({
  weeks,
  period,
  pages,
  revisions,
  reviews,
}: {
  weeks: WeekBar[];
  period: PeriodId;
  pages: number;
  revisions: number;
  reviews: number;
}) => {
  const max = Math.max(...weeks.map((week) => week.pages), 1);
  const scale = Math.max(SCALE_MIN, max);
  const over = weeks.length > OVERFLOW_WEEKS;
  return (
    <figure
      data-testid="perf-chart"
      className="border-line-line1 rounded-section p-card-pad relative border bg-white pb-3"
      aria-label={
        period === 'week'
          ? '주마다 쓴 쪽'
          : period === 'month'
            ? '달마다 쓴 쪽'
            : '지금까지 쓴 쪽'
      }
    >
      {period === 'week' && (
        <div
          className="flex h-55 items-end gap-4 overflow-x-auto pb-1"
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
              label={monthDayLabel(week.weekStart)}
              pages={week.pages}
              scale={scale}
              current={index === weeks.length - 1}
            />
          ))}
        </div>
      )}
      {period === 'month' && (
        <div className="flex h-55 items-end">
          <Bar
            label="이번 달"
            pages={pages}
            scale={Math.max(SCALE_MIN, pages)}
            current
          />
        </div>
      )}
      {period === 'total' && (
        <div className="gap-grid-gap shell:grid-cols-3 grid grid-cols-1">
          {[
            ['쓴 쪽', pages],
            ['고친 횟수', revisions],
            ['회독', reviews],
          ].map(([label, value]) => (
            <div
              key={label}
              className="border-line-line1 rounded-card p-card-pad border"
            >
              <span className="font-body2-heading text-gray-9">{label}</span>
              <b className="font-headline2-heading text-text-main numeric-tabular block">
                {value}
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
        <span className="gap-inline-gap-xs flex items-center">
          <i className="bg-orange-9 size-2.5 rounded-sm" />쓴 쪽
        </span>
      </div>
    </figure>
  );
};
