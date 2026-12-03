import { monthDayLabel } from '@/features/app-shell/model/format';

import type { WeekKind } from './weekly-pages-chart';

export type WeekGroup = WeekKind & { reflectionLine?: string | null };

const MAX_ROWS = 6;
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * 시안 perf.html:88-89 `.wbk` — 주마다 묶어 보기. 칸: 주 · 종류별 횟수 · 그 주 회고 한 줄.
 * 사진·선생님 한마디 칸은 연결된 테이블이 없어 그리지 않는다. 활동·회고가 없는 주는 건너뛴다.
 */
export const WeekGroups = ({ weeks }: { weeks: WeekGroup[] }) => {
  const rows = weeks
    .filter(
      (week) =>
        week.pages + week.blankSolves + week.reviews > 0 || week.reflectionLine
    )
    .reverse()
    .slice(0, MAX_ROWS);
  return (
    <section
      aria-label="주마다 묶어 보기"
      data-testid="perf-week-groups"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="font-headline2-heading text-text-main">
        주마다 묶어 보기
      </h2>
      {rows.length === 0 ? (
        <p className="font-body2-normal text-gray-9">
          쓰고 푼 기록이 쌓이면 주마다 묶여서 보여요.
        </p>
      ) : (
        <ul className="gap-content-gap flex flex-col">
          {rows.map((week) => (
            <li
              key={week.weekStart}
              data-testid="perf-week-row"
              className="border-line-line1 rounded-card p-card-pad gap-content-gap shell:grid-cols-[7rem_10rem_minmax(0,1fr)] grid grid-cols-2 items-center border bg-white"
            >
              <div>
                <b className="font-body1-heading text-text-main block">
                  {monthDayLabel(week.weekStart)}
                </b>
                <small className="font-caption-normal text-gray-9">
                  ~ {monthDayLabel(addDays(week.weekStart, 6))}
                </small>
              </div>
              <div className="font-caption-normal text-gray-9 flex flex-col">
                <span>개념노트 {week.pages}</span>
                <span>풀이 {week.blankSolves}</span>
                <span>회독 {week.reviews}</span>
              </div>
              {week.reflectionLine && (
                <p className="font-body2-normal text-text-main shell:col-span-1 col-span-2">
                  {week.reflectionLine}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
