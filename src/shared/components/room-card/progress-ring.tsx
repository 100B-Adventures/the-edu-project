type ProgressRingProps = {
  /** 오늘이 몇 일차인지(1 ~ total). */
  day: number;
  /** 프로그램 일수. 칸 수가 된다. */
  total: number;
};

/**
 * 시안 3.1.13 day-room `ring({day,total})`: 프로그램 일수만큼 선 칸을 12시에서 시계 방향으로 놓고
 * 오늘 일차까지 주황으로 채운다(오늘 칸은 3px 더 길게). 칸 수와 채움은 모두 데이터로 그린다.
 */
export const ProgressRing = ({ day, total }: ProgressRingProps) => {
  const last = day >= total;
  return (
    <div
      role="img"
      aria-label={`${total}일 중 ${day}일차`}
      data-testid="room-progress-ring"
      data-day={day}
      data-total={total}
      className="relative flex-none size-20.5 shell:size-33"
    >
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        className="size-full"
      >
        {Array.from({ length: total }, (_, index) => (
          <line
            key={index}
            x1="60"
            y1={index === day - 1 ? 3 : 6}
            x2="60"
            y2="17"
            strokeWidth={index === day - 1 ? 4 : 3.2}
            strokeLinecap="round"
            transform={`rotate(${((index * 360) / total).toFixed(2)} 60 60)`}
            className={index < day ? 'stroke-orange-9' : 'stroke-gray-3'}
          />
        ))}
      </svg>
      <span
        aria-hidden="true"
        className="absolute inset-0 flex flex-col items-center justify-center"
      >
        <b className="font-headline2-heading text-text-main numeric-tabular leading-none">
          {day}
          <small className="font-caption-heading">일차</small>
        </b>
        <span className="font-caption-normal text-gray-9">
          {last ? '마지막 날' : `${total}일 중`}
        </span>
      </span>
    </div>
  );
};
