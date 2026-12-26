'use client';

import { useMemo, useState } from 'react';

import { useRouter } from 'next/navigation';

import type {
  BlockInput,
  ScheduleBlock,
} from '@/features/schedule/api/schedule-api';
import { ScheduleSidePanel } from '@/features/schedule/components/schedule-side-panel';
import {
  TRACK_LABEL,
  type WeekDay,
  WeekTimeGrid,
} from '@/features/schedule/components/week-time-grid';
import {
  useScheduleMutations,
  useScheduleQuery,
} from '@/features/schedule/hooks/use-schedule';
import { blockDestination } from '@/features/schedule/model/block-destination';
import { layoutOverlaps } from '@/features/schedule/model/overlap-layout';
import {
  buildAxis,
  distributeByKind,
  minuteLabel,
} from '@/features/schedule/model/time-axis';
import { PenIcon } from '@/shared/components/icons';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { usePendingIds } from '@/shared/hooks/use-pending-ids';

const toDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const mondayOf = (date: Date) => {
  const copy = new Date(date);
  const day = copy.getDay() || 7;
  copy.setDate(copy.getDate() - day + 1);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * 시안 plan.html: 본문 1fr | 오른쪽 320(간격 20). ≤1023 은 오른쪽 칸이 아래로 내려간다.
 * 안쪽 = 시간 축 격자 카드 + 등록·배분 패널.
 */
/** navigateBlocks: 내 학습의 이번 주 칸(시안 today.html:173)만 true. plan 탭은 이동 없이 편집만(plan.html:79). */
export const WeekSchedule = ({
  navigateBlocks = false,
}: {
  navigateBlocks?: boolean;
}) => {
  const router = useRouter();
  const deletingBlocks = usePendingIds<number>();
  const goBlock = (block: ScheduleBlock) => {
    const href = blockDestination(block);
    if (!href) return false;
    router.push(href);
    return true;
  };
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [lastInput, setLastInput] = useState<BlockInput | null>(null);
  const start = mondayOf(new Date());
  start.setDate(start.getDate() + weekOffset * 7);
  const todayKey = toDate(new Date());
  const days: WeekDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return {
      key: toDate(date),
      weekday: WEEKDAYS[date.getDay()] as string,
      date: date.getDate(),
      isToday: toDate(date) === todayKey,
    };
  });
  const from = days[0]?.key as string;
  const to = days[6]?.key as string;
  const query = useScheduleQuery(from, to);
  const mutations = useScheduleMutations();
  const blocks = useMemo(() => query.data?.blocks ?? [], [query.data]);

  const layouts = useMemo(
    () =>
      Object.fromEntries(
        days.map((day) => [
          day.key,
          layoutOverlaps(blocks.filter((block) => block.date === day.key)),
        ])
      ),
    // days 는 from 으로 정해진다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blocks, from]
  );
  const axis = useMemo(() => buildAxis(blocks), [blocks]);
  const totals = useMemo(() => distributeByKind(blocks), [blocks]);
  const detail = blocks.filter((block) => selected.includes(block.id));

  const create = (input: BlockInput, onSaved: () => void) => {
    setLastInput(input);
    mutations.create.mutate(input, { onSuccess: onSaved });
  };

  return (
    <div
      className="gap-block-gap @container flex min-w-0 flex-col"
      data-testid="week-schedule"
    >
      <div className="gap-inline-gap flex items-center justify-end">
        <Button
          variant="ghost"
          onClick={() => setWeekOffset((value) => value - 1)}
        >
          이전 주
        </Button>
        <strong className="font-body2-heading text-gray-12 tabular-nums">
          {from} ~ {to}
        </strong>
        <Button
          variant="ghost"
          onClick={() => setWeekOffset((value) => value + 1)}
        >
          다음 주
        </Button>
      </div>

      {query.isError && (
        <ScreenState
          status="error"
          error={{ onRetry: () => query.refetch() }}
        />
      )}
      {!query.isPending && !query.isError && blocks.length === 0 && (
        <p
          className="border-line-line1 rounded-card font-body2-heading text-gray-11 border border-dashed p-10 text-center"
          data-testid="week-empty"
        >
          아직 내가 등록한 일정이 없어요. 내 할 일 등록 칸에서 하나 넣어 보세요.
        </p>
      )}

      <div className="@min-odok-weekwide:grid-cols-[minmax(0,1fr)_320px] grid min-w-0 grid-cols-1 items-start gap-5">
        <div className="gap-block-gap flex min-w-0 flex-col">
          <WeekTimeGrid
            days={days}
            layouts={layouts}
            axis={axis}
            onSelect={setSelected}
            onNavigate={navigateBlocks ? goBlock : undefined}
          />
          {detail.length > 0 && (
            <div
              className="border-line-line1 rounded-card gap-inline-gap flex flex-col border bg-white p-4"
              data-testid="week-block-detail"
            >
              {detail.map((block) => (
                <div
                  key={block.id}
                  className="gap-content-gap flex items-center justify-between"
                >
                  <span className="font-body2-heading text-gray-12 min-w-0">
                    <b className="block truncate">{block.title}</b>
                    <small className="font-caption-normal text-gray-8">
                      {minuteLabel(block.startMin)} ~{' '}
                      {minuteLabel(block.endMin)} · {TRACK_LABEL[block.track]}
                    </small>
                  </span>
                  <Button
                    variant="outlined"
                    aria-label={`${block.title} 삭제`}
                    disabled={deletingBlocks.pendingIds.has(block.id)}
                    onClick={() =>
                      void deletingBlocks.run(block.id, async () => {
                        await mutations.remove.mutateAsync(block.id);
                        // 지운 것만 뺀다. 그 사이 연 다른 블록의 상세는 그대로 둔다.
                        setSelected((ids) =>
                          ids.filter((id) => id !== block.id)
                        );
                      })
                    }
                  >
                    삭제
                  </Button>
                </div>
              ))}
              <Button
                variant="ghost"
                onClick={() => setSelected([])}
              >
                닫기
              </Button>
            </div>
          )}
          {mutations.create.isError && lastInput && (
            <div
              role="alert"
              data-testid="week-save-error"
              className="border-line-line1 rounded-card gap-content-gap flex items-center border bg-white p-4"
            >
              <PenIcon
                className="text-orange-9 shrink-0"
                size={24}
              />
              <span className="font-body2-normal text-gray-11 mr-auto">
                <b className="font-body1-heading text-gray-12 block">
                  저장하지 못했어요 · 다시
                </b>
                쓰던 내용은 그대로 있어요. 시간표에는 아직 안 들어갔어요
              </span>
              <Button
                variant="outlined"
                disabled={mutations.create.isPending}
                onClick={() => mutations.create.mutate(lastInput)}
              >
                다시
              </Button>
            </div>
          )}
        </div>
        <ScheduleSidePanel
          dayOptions={days.map((day) => ({
            key: day.key,
            label: `${day.weekday} ${day.key.slice(5).replace('-', '/')}`,
          }))}
          totals={totals}
          pending={mutations.create.isPending}
          onCreate={create}
        />
      </div>
    </div>
  );
};
