'use client';

import { useEffect, useRef } from 'react';

import type { ScheduleBlock } from '@/features/schedule/api/schedule-api';
import type { PositionedBlock } from '@/features/schedule/model/overlap-layout';
import {
  type Axis,
  BLOCK_GAP_PX,
  HOUR_PX,
  MAX_BODY_PX,
  axisBodyHeight,
  blockRect,
  foldGroups,
  initialScrollTop,
  isBlockDone,
  minuteLabel,
} from '@/features/schedule/model/time-axis';

export const TRACK_LABEL = {
  TEACHER: '선생님 배정',
  SELF: '내가 등록',
  ACADEMY: '학원·인강',
} as const;

export const TRACK_TONE = {
  TEACHER: 'bg-orange-9 text-white',
  SELF: 'border-2 border-gray-12 bg-white text-gray-12',
  ACADEMY: 'bg-gray-3 text-gray-11',
} as const;

export type WeekDay = {
  key: string;
  weekday: string;
  date: number;
  isToday: boolean;
};

type Props = {
  days: WeekDay[];
  layouts: Record<string, PositionedBlock<ScheduleBlock>[]>;
  axis: Axis;
  onSelect: (ids: number[]) => void;
  /** 내 학습의 이번 주 칸에서만 넘긴다(TD9). 돌려준 이동이 있으면 선택 대신 이동한다. */
  onNavigate?: (block: ScheduleBlock) => boolean;
};

/** 시안 plan.html 의 칸 틀: 시각 열 + 요일 7칸. 칸 폭이 90 미만이면 겹침을 한 칸 + "+N" 으로 접는다. */
const COLUMNS =
  'grid grid-cols-[48px_repeat(7,minmax(0,1fr))] shell:grid-cols-[52px_repeat(7,minmax(0,1fr))]';

export const WeekTimeGrid = ({
  days,
  layouts,
  axis,
  onSelect,
  onNavigate,
}: Props) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const all = Object.values(layouts).flat();
  const firstMin = all.length ? Math.min(...all.map((b) => b.startMin)) : -1;

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = initialScrollTop(all, axis);
    }
    // 블록 구성이 바뀌어 가장 이른 시각이 달라졌을 때만 다시 맞춘다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstMin, axis.startHour]);

  return (
    <section
      aria-label="이번 주 시간표"
      data-testid="week-time-grid"
      className="border-line-line1 rounded-card max-w-full overflow-hidden border bg-white"
    >
      <div className="max-w-full overflow-x-auto">
        <div className="min-w-odok-weekgrid shell:min-w-0">
          <div
            className={`${COLUMNS} border-line-line1 border-b`}
            data-testid="week-day-header"
          >
            <div />
            {days.map((day) => (
              <div
                key={day.key}
                className="font-caption-heading text-gray-11 px-1 py-2 text-center"
              >
                {day.weekday}
                <b
                  className={
                    day.isToday
                      ? 'font-body1-heading bg-orange-9 mx-auto mt-0.5 block size-8 rounded-full leading-8 text-white'
                      : 'font-body1-heading text-gray-12 block'
                  }
                >
                  {day.date}
                </b>
              </div>
            ))}
          </div>
          <div
            ref={bodyRef}
            className="overflow-y-auto"
            style={{ maxHeight: MAX_BODY_PX }}
            data-testid="week-body"
          >
            <div
              className={`${COLUMNS} relative`}
              style={{ height: axisBodyHeight(axis) }}
            >
              <div data-testid="week-time-axis">
                {axis.hours.map((hour) => (
                  <div
                    key={hour}
                    className="font-caption-heading border-gray-3 text-gray-8 border-t px-2 text-right whitespace-nowrap tabular-nums"
                    style={{ height: HOUR_PX }}
                  >
                    {String(hour).padStart(2, '0')}:00
                  </div>
                ))}
              </div>
              {days.map((day) => {
                const blocks = layouts[day.key] ?? [];
                const byId = new Map(blocks.map((block) => [block.id, block]));
                return (
                  <div
                    key={day.key}
                    data-testid={`week-day-${day.key}`}
                    className={`border-gray-3 @container relative border-l ${day.isToday ? 'bg-orange-1' : ''}`}
                  >
                    {blocks
                      .filter((block) => block.column < 2)
                      .map((block) => {
                        const rect = blockRect(block, axis);
                        const done = isBlockDone(block);
                        const overlapped = block.columnCount > 1;
                        const place =
                          block.column === 0
                            ? overlapped
                              ? 'left-1 right-1 @min-odok-cell:right-1/2'
                              : 'left-1 right-1'
                            : 'right-1 left-1/2 hidden @min-odok-cell:block';
                        return (
                          <button
                            key={block.id}
                            type="button"
                            data-testid={`week-block-${block.id}`}
                            data-track={block.track}
                            data-done={done || undefined}
                            aria-label={`${block.title} ${minuteLabel(block.startMin)}`}
                            onClick={() => {
                              if (onNavigate?.(block)) return;
                              onSelect([block.id]);
                            }}
                            className={`${TRACK_TONE[block.track]} ${place} font-caption-heading absolute overflow-hidden rounded-lg px-1.5 py-1 text-left leading-snug ${done ? 'opacity-55' : ''}`}
                            style={{ top: rect.top, height: rect.height }}
                          >
                            <span className="line-clamp-2 block">
                              {block.title}
                            </span>
                            <small className="font-caption-normal shell:block hidden opacity-85">
                              {TRACK_LABEL[block.track]}
                            </small>
                            {done && (
                              <span className="font-caption-normal absolute right-1.5 bottom-1">
                                완료
                              </span>
                            )}
                          </button>
                        );
                      })}
                    {foldGroups(blocks).map((fold) => {
                      const anchor = byId.get(fold.anchorId);
                      if (!anchor) return null;
                      const rect = blockRect(anchor, axis);
                      return (
                        <button
                          key={`fold-${fold.group}`}
                          type="button"
                          data-testid={`week-fold-${day.key}-${fold.group}`}
                          aria-label={`겹친 일정 ${fold.ids.length}개 보기`}
                          onClick={() => onSelect(fold.ids)}
                          className={`font-caption-heading border-orange-9 text-orange-11 absolute right-1 z-10 h-6 rounded-full border bg-white px-2 ${fold.hiddenWide === 0 ? '@min-odok-cell:hidden' : ''}`}
                          style={{
                            top: rect.top + rect.height - BLOCK_GAP_PX * 2,
                          }}
                        >
                          <span className="@min-odok-cell:hidden">
                            +{fold.hiddenNarrow}
                          </span>
                          <span className="@min-odok-cell:inline hidden">
                            +{fold.hiddenWide}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
