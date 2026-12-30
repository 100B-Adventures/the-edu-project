import type { GrowthPeriods, PeriodBlock } from '@/entities/shell';

import type { PeriodId } from './period-tabs';

type Level = NonNullable<GrowthPeriods['level']>;

const Tile = ({
  label,
  value,
  unit,
  sub,
  subClassName,
  delta,
  className,
  children,
  testId,
  lead = false,
}: {
  /** 첫 칸: 폰에서도 큰 숫자를 34 로 둔다(시안 .k4 .cn b). */
  lead?: boolean;
  label: string;
  value: number | string;
  unit?: string;
  sub?: string;
  subClassName?: string;
  delta?: string;
  className?: string;
  children?: React.ReactNode;
  testId?: string;
}) => (
  <div
    data-testid={testId}
    className={`border-line-line1 rounded-card px-card-pad flex flex-col border py-4 ${className ?? ''}`}
  >
    <small className="perf-stat-label text-gray-9">{label}</small>
    <b
      className={`perf-stat-value text-text-main numeric-tabular ${lead ? 'perf-stat-value-lead' : ''}`}
    >
      {value}
      {unit}
    </b>
    {children}
    {sub && (
      <span className={subClassName ?? 'font-caption-normal text-gray-10'}>
        {sub}
      </span>
    )}
    {delta && (
      <em className="font-caption-heading text-system-success-text mt-1 not-italic">
        {delta}
      </em>
    )}
  </div>
);

/**
 * 시안 perf.html:11-15·70-82 `.k4` — 1024 이상 4열, 미만 2열.
 * 칸: 개념노트 쓰고 고친 것 · 백지 풀이(blank_retry_session) · 회독 · 레벨·경험치(user_level + 이 기간 EXP).
 */
export const StatGrid = ({
  total,
  delta,
  period,
  level,
  deltaLabel,
}: {
  total: PeriodBlock;
  delta: PeriodBlock;
  period: PeriodId;
  level?: Level | null;
  deltaLabel: string;
  expSub?: string;
}) => (
  <div
    data-testid="perf-k4"
    className="shell:grid-cols-4 shell:gap-3 grid grid-cols-2 gap-2"
  >
    <Tile
      label="개념노트 쓰고 고친 것"
      lead
      value={total.pagesWritten + total.revisions}
      sub={`쓴 ${total.pagesWritten}쪽 · 고친 ${total.revisions}번`}
      delta={
        period === 'total'
          ? deltaLabel
          : `${deltaLabel} +${delta.pagesWritten + delta.revisions}`
      }
    />
    <Tile
      label="백지 풀이"
      value={total.blankSolves}
      unit="문제"
      delta={
        period === 'total' ? deltaLabel : `${deltaLabel} +${delta.blankSolves}`
      }
    />
    <Tile
      label="회독"
      value={total.reviews}
      unit="번"
      delta={
        period === 'total' ? deltaLabel : `${deltaLabel} +${delta.reviews}`
      }
    />
    <Tile
      label={level ? '레벨' : '경험치'}
      testId="perf-level"
      value={level ? `Lv.${level.level}` : total.exp}
      sub={
        level
          ? `${level.currentLevelExp ?? level.exp} / ${level.expPerLevel ?? level.exp + level.expToNextLevel} EXP`
          : period === 'total'
            ? `${total.exp} EXP · 오독공 활동 기준`
            : `${delta.exp} EXP`
      }
      subClassName="font-caption-heading text-system-success-text"
      delta={period === 'total' ? '오독공 활동 기준' : undefined}
    >
      {level && (
        <span
          className="bg-gray-3 my-1 block h-1.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-label="다음 레벨까지"
          aria-valuenow={level.progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i
            className="bg-orange-9 block h-full"
            style={{ width: `${level.progressPercent}%` }}
          />
        </span>
      )}
    </Tile>
  </div>
);
