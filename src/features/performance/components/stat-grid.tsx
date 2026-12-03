import type { PeriodBlock } from '@/entities/shell';

import type { PeriodId } from './period-tabs';

const Tile = ({
  label,
  value,
  unit,
  sub,
  className,
}: {
  label: string;
  value: number;
  unit?: string;
  sub?: string;
  className?: string;
}) => (
  <div
    className={`border-line-line1 rounded-card px-card-pad py-content-gap flex flex-col border ${className ?? ''}`}
  >
    <small className="font-body2-heading text-gray-9">{label}</small>
    <b className="font-display3-heading text-text-main numeric-tabular">
      {value}
      {unit}
    </b>
    {sub && <span className="font-caption-normal text-gray-9">{sub}</span>}
  </div>
);

/**
 * 시안 perf.html:11-15·70-82 `.k4` — 1024 이상 4열, 미만 2열. 칸: 개념노트 쓰고 고친 것 · 회독 · 경험치.
 * 백지 풀이 문제 수·레벨 칸은 성과 API 에 값이 없어 칸을 만들지 않는다(값을 지어내지 않는다).
 */
export const StatGrid = ({
  block,
  period,
  expSub,
}: {
  block: PeriodBlock;
  period: PeriodId;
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
      label="회독"
      value={block.reviews}
      unit="번"
    />
    <Tile
      label="경험치"
      value={block.exp}
      sub={period === 'total' ? '오독공 활동 기준' : expSub}
      className="bg-orange-1"
    />
  </div>
);
