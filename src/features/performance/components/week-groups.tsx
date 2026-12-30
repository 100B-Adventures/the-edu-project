import Image from 'next/image';

import { monthDayLabel } from '@/features/app-shell/model/format';

import type { WeekKind } from './weekly-pages-chart';

export type WeekGroup = WeekKind & {
  reflectionLine?: string | null;
  photoUrls?: string[];
  teacherLine?: string | null;
};

const MAX_ROWS = 6;
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const slashDay = (iso: string) =>
  `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/**
 * 시안 perf.html:88-89·123 `.wbk` — 주 · 종류별 횟수 · 사진 · 내 한 줄 · 선생님 한마디.
 * 값이 없는 칸은 다른 데이터를 꾸며 넣지 않고 빈 상태 문구를 쓴다.
 */
export const WeekGroups = ({
  weeks,
  title = '주마다 묶어 보기',
}: {
  weeks: WeekGroup[];
  /** 시안 perf.html:124 — 전체 탭은 "지금까지 묶어 보기". */
  title?: string;
}) => {
  const rows = weeks
    .filter(
      (week) =>
        week.pages + week.blankSolves + week.reviews > 0 ||
        week.reflectionLine ||
        week.teacherLine ||
        week.photoUrls?.length
    )
    .reverse()
    .slice(0, MAX_ROWS);
  return (
    <section
      aria-label={title}
      data-testid="perf-week-groups"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="perf-h2 text-text-main">{title}</h2>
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
              className="border-line-line1 rounded-card p-card-pad gap-content-gap shell:grid-cols-[7rem_9rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] grid grid-cols-2 items-center border bg-white"
            >
              <div>
                <b className="font-body1-heading text-text-main block">
                  {week.label ? `${week.label}차` : slashDay(week.weekStart)}
                </b>
                <small className="font-caption-normal text-gray-9">
                  {slashDay(week.weekStart)} ~{' '}
                  {slashDay(addDays(week.weekStart, 6))}
                </small>
              </div>
              <div className="font-caption-normal text-gray-9 flex flex-col">
                <span>개념노트 {week.pages}</span>
                <span>풀이 {week.blankSolves}</span>
                <span>회독 {week.reviews}</span>
              </div>
              <div className="gap-inline-gap-xs shell:col-span-1 col-span-2 grid grid-cols-2">
                {(week.photoUrls ?? []).slice(0, 2).map((url, index) => (
                  <Image
                    key={url}
                    src={url}
                    alt={`${week.label ?? monthDayLabel(week.weekStart)} 노트 사진 ${index + 1}`}
                    width={160}
                    height={96}
                    unoptimized
                    className="rounded-row h-18 w-full object-cover"
                  />
                ))}
                {(week.photoUrls ?? []).length === 0 && (
                  <span className="bg-gray-1 rounded-row font-caption-normal text-gray-8 col-span-2 flex h-18 items-center justify-center">
                    노트 사진이 아직 없어요
                  </span>
                )}
              </div>
              <p className="font-body2-normal text-text-main shell:col-span-1 col-span-2">
                <small className="font-caption-heading text-gray-9 block">
                  나의 한 줄
                </small>
                {/* 값이 없는 주는 안 남겼다고 단정하지 않는다. */}
                {week.reflectionLine || '–'}
              </p>
              <p className="font-body2-normal text-gray-10 shell:col-span-1 col-span-2">
                <small className="font-caption-heading text-gray-9 block">
                  선생님 한마디
                </small>
                {week.teacherLine ?? '선생님 한마디가 아직 없어요'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
