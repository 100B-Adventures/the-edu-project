import { TRACK_LABEL } from '@/features/schedule/components/week-time-grid';
import { TRACK_ORDER } from '@/features/schedule/model/time-axis';

const SWATCH = {
  TEACHER: 'bg-orange-9',
  SELF: 'border-2 border-gray-12 bg-white',
  ACADEMY: 'bg-gray-4',
} as const;

/** 시안 `.lg` 범례: 선생님 배정(주황) · 내가 등록(검정 테두리) · 학원·인강(회색). */
export const ScheduleLegend = ({ className = '' }: { className?: string }) => (
  <div
    aria-label="시간표 트랙 범례"
    className={`font-caption-heading text-gray-11 flex flex-wrap gap-3 ${className}`}
  >
    {TRACK_ORDER.map((track) => (
      <span
        key={track}
        className="flex items-center gap-1.5"
      >
        <i className={`${SWATCH[track]} inline-block size-3 rounded-sm`} />
        {TRACK_LABEL[track]}
      </span>
    ))}
  </div>
);
