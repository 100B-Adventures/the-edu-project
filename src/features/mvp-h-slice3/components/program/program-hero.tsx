import {
  PROGRAM_TOTAL_DAYS,
  dayTopic,
  formatMonthDay,
  programHeadline,
  ringPercent,
} from '../../model/program-progress';
import type { Program, ProgramDay } from '../../model/types';

const RING_RADIUS = 52;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** 맨 위 전폭 머리: 큰 제목 + 부제 + 진행 고리(시안 .hero). */
export const ProgramHero = ({
  program,
  days,
  loading = false,
}: {
  program: Program | null;
  days: ProgramDay[];
  /** 진행표를 조회하는 중. 끝났는데 프로그램이 없으면(무료 계정) 부제 줄은 비운다. */
  loading?: boolean;
}) => {
  const head = programHeadline(program);
  const percent = ringPercent(days, program?.totalDays || PROGRAM_TOTAL_DAYS);
  const today = days.find((day) => day.dayNo === program?.currentDay);
  const lastDate = formatMonthDay(days[days.length - 1]?.date);
  const sub = today
    ? [`${today.dayNo}일차`, dayTopic(today), lastDate && `${lastDate} 끝`]
        .filter(Boolean)
        .join(' · ')
    : program && program.currentDay === 0
      ? program.status === 'ACTIVE'
        ? [
            formatMonthDay(days[0]?.date) &&
              `${formatMonthDay(days[0]?.date)}에 시작해요`,
            '길은 미리 볼 수 있어요',
          ]
            .filter(Boolean)
            .join(' · ')
        : '선생님이 확인한 뒤 길이 열려요'
      : loading
        ? '진행표를 불러오고 있어요'
        : '';
  return (
    <section
      aria-label="58일 진행 머리"
      data-testid="p58-hero"
      className="gap-block-gap flex items-center"
    >
      <div className="min-w-0">
        <h1 className="font-headline1-heading text-odok-ptitle! max-shell:text-odok-ptitle-sm! font-odok-heavy! text-text-main text-heading-wrap">
          {head.lead} <em className="text-orange-9 not-italic">{head.em}</em>
        </h1>
        <p
          title={sub}
          className="font-body2-normal text-gray-9 mt-content-gap line-clamp-1"
        >
          {sub}
        </p>
      </div>
      <div
        data-testid="p58-hero-ring"
        role="img"
        aria-label={`과정 진행률 ${percent}%`}
        className="shell:size-30 relative ml-auto size-19 shrink-0"
      >
        <svg
          viewBox="0 0 120 120"
          className="size-full -rotate-90"
          aria-hidden
        >
          <circle
            cx="60"
            cy="60"
            r={RING_RADIUS}
            fill="none"
            strokeWidth="10"
            className="stroke-gray-2"
          />
          <circle
            cx="60"
            cy="60"
            r={RING_RADIUS}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - percent / 100)}
            className="stroke-orange-9"
          />
        </svg>
        <b className="font-headline2-heading text-text-main absolute inset-0 flex items-center justify-center">
          {percent}
          <small className="font-caption-heading">%</small>
        </b>
      </div>
    </section>
  );
};
