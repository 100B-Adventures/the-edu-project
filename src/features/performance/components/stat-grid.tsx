import type { GrowthPeriods, PeriodBlock } from '@/entities/shell';

import type { PeriodId } from './period-tabs';

type Level = NonNullable<GrowthPeriods['level']>;

const Tile = ({
  label,
  value,
  unit,
  sub,
  className,
  children,
  testId,
}: {
  label: string;
  value: number | string;
  unit?: string;
  sub?: string;
  className?: string;
  children?: React.ReactNode;
  testId?: string;
}) => (
  <div
    data-testid={testId}
    className={`border-line-line1 rounded-card px-card-pad py-content-gap flex flex-col border ${className ?? ''}`}
  >
    <small className="font-body2-heading text-gray-9">{label}</small>
    <b className="font-display3-heading text-text-main numeric-tabular">
      {value}
      {unit}
    </b>
    {children}
    {sub && <span className="font-caption-normal text-gray-9">{sub}</span>}
  </div>
);

/**
 * 시안 perf.html:11-15·70-82 `.k4` — 1024 이상 4열, 미만 2열.
 * 칸: 개념노트 쓰고 고친 것 · 백지 풀이(blank_retry_session) · 회독 · 레벨·경험치(user_level + 이 기간 EXP).
 */
export const StatGrid = ({
  block,
  period,
  level,
  expSub,
}: {
  block: PeriodBlock;
  period: PeriodId;
  level?: Level | null;
  expSub?: string;
}) => (
  <div
    data-testid="perf-k4"
    className="gap-grid-gap shell:grid-cols-4 grid grid-cols-2"
  >
    <Tile
      label="개념노트 쓰고 고친 것"
      value={block.pagesWritten + block.revisions}
      sub={`쓴 ${block.pagesWritten}쪽 · 고친 ${block.revisions}번`}
    />
    <Tile
      label="백지 풀이"
      value={block.blankSolves}
      unit="문제"
    />
    <Tile
      label="회독"
      value={block.reviews}
      unit="번"
    />
    <Tile
      label="레벨 · 경험치"
      testId="perf-level"
      value={level ? `Lv ${level.level}` : block.exp}
      sub={
        period === 'total'
          ? `${block.exp} EXP · 오독공 활동 기준`
          : `이 기간 ${block.exp} EXP${expSub ? ` · ${expSub}` : ''}`
      }
      className="bg-orange-1"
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
