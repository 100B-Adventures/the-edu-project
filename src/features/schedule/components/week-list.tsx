'use client';

import { useMemo, useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  useCreateTodo,
  useStudentTodosQuery,
  useUpdateTodo,
} from '@/features/dashboard/hooks';
import type {
  BlockInput,
  ScheduleBlock,
} from '@/features/schedule/api/schedule-api';
import { ScheduleSidePanel } from '@/features/schedule/components/schedule-side-panel';
import {
  useScheduleMutations,
  useScheduleQuery,
} from '@/features/schedule/hooks/use-schedule';
import { blockDestination } from '@/features/schedule/model/block-destination';
import {
  KIND_LABEL,
  distributeByKind,
  minuteLabel,
} from '@/features/schedule/model/time-axis';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const SOURCE_LABEL = {
  TEACHER: '선생님',
  SELF: '내가 넣음',
  ACADEMY: '학원·인강',
} as const;

const toKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const mondayOf = (date: Date) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() - (copy.getDay() || 7) + 1);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

/**
 * 내 학습 '이번 주'(시안 3.1.9 today.html#range=week, PRD AC-84b): 주간 목록(체크·출처 배지) + '+ 내가 할 일 넣기' + 요일 일곱 칸.
 * '+ 내가 할 일 넣기' 를 누르면 종류·요일·시간을 고르는 등록 칸(plan.html 에서 합친 '시간표에 넣기')이 펴진다.
 */
export const WeekList = () => {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const todayKey = toKey(new Date());
  const days = useMemo(() => {
    const start = mondayOf(new Date());
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return {
        key: toKey(date),
        weekday: WEEKDAYS[date.getDay()] as string,
        date: date.getDate(),
        month: date.getMonth() + 1,
      };
    });
  }, []);
  const from = days[0]?.key as string;
  const to = days[6]?.key as string;
  const query = useScheduleQuery(from, to);
  const mutations = useScheduleMutations();
  const todosQuery = useStudentTodosQuery();
  const updateTodo = useUpdateTodo();
  const createTodo = useCreateTodo();
  const [checking, setChecking] = useState(false);
  const blocks = useMemo(
    () =>
      [...(query.data?.blocks ?? [])].sort(
        (a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin
      ),
    [query.data]
  );
  const totals = useMemo(() => distributeByKind(blocks), [blocks]);
  const todoStatus = new Map(
    (todosQuery.data?.items ?? []).map((todo) => [todo.id, todo.status])
  );
  const isDone = (block: ScheduleBlock) =>
    (block.todoId !== null && todoStatus.get(block.todoId) === 'DONE') ||
    (block.plannedMinutes > 0 && block.actualMinutes >= block.plannedMinutes);
  const doneCount = blocks.filter(isDone).length;
  const weekdayOf = (key: string) => days.find((day) => day.key === key);

  const create = (input: BlockInput, onSaved: () => void) =>
    mutations.create.mutate(input, { onSuccess: onSaved });
  /**
   * 체크하면 완료(PRD AC-84b '+ 내가 할 일 넣기로 넣고 체크하면 완료된다'). 학생이 직접 넣은 줄은 할 일이 아직 없으므로
   * 할 일을 만들어 그 줄에 이어 붙인 뒤 완료로 바꾼다(A067). 앱이 만든 줄(선생님·58일)은 원래 할 일로 완료한다.
   */
  const complete = async (block: ScheduleBlock) => {
    setChecking(true);
    try {
      let todoId = block.todoId;
      if (todoId === null) {
        const todo = await createTodo.mutateAsync({ title: block.title });
        todoId = todo.id;
        await mutations.update.mutateAsync({
          id: block.id,
          input: {
            date: block.date,
            startMin: block.startMin,
            endMin: block.endMin,
            track: block.track,
            kind: block.kind,
            title: block.title,
            todoId,
            treeNodeId: block.treeNodeId,
          },
        });
      }
      await updateTodo.mutateAsync({ id: todoId, input: { status: 'DONE' } });
    } catch {
      // 실패하면 체크가 그대로 비어 있다. 다시 누르면 이어서 시도한다.
    } finally {
      setChecking(false);
    }
  };
  const go = (block: ScheduleBlock) => {
    const href = blockDestination(block);
    if (href) router.push(href);
  };

  return (
    <div
      className="gap-block-gap flex min-w-0 flex-col"
      data-testid="week-list-view"
    >
      <div className="gap-inline-gap flex flex-wrap items-baseline">
        <h2 className="font-headline2-heading text-text-main">
          이번 주 시간표
        </h2>
        <small className="font-body2-heading text-gray-9">
          {blocks.length}개 중 {doneCount}개 완료
        </small>
      </div>
      {query.isError && (
        <ScreenState
          status="error"
          error={{ onRetry: () => query.refetch() }}
        />
      )}
      {!query.isPending && !query.isError && blocks.length === 0 && (
        <p
          className="border-line-line1 rounded-card font-body2-heading text-gray-11 border border-dashed p-8 text-center"
          data-testid="week-empty"
        >
          아직 내가 등록한 일정이 없어요. 아래 내가 할 일 넣기로 하나 넣어
          보세요.
        </p>
      )}
      <ul className="gap-inline-gap flex flex-col">
        {blocks.map((block) => {
          const done = isDone(block);
          const day = weekdayOf(block.date);
          const canCheck =
            (block.todoId !== null || block.track === 'SELF') && !done;
          return (
            <li
              key={block.id}
              data-testid="week-item"
              className={cn(
                'border-line-line1 rounded-card min-h-touch-min gap-content-gap p-card-pad flex items-center border bg-white',
                done && 'bg-gray-1'
              )}
            >
              <Button
                variant="unstyled"
                size="none"
                aria-label={`${block.title} ${done ? '완료' : '완료로 표시'}`}
                aria-pressed={done}
                disabled={!canCheck || checking || updateTodo.isPending}
                onClick={() => void complete(block)}
                className={cn(
                  'min-h-touch-min min-w-touch-min flex shrink-0 items-center justify-center'
                )}
              >
                <span
                  className={cn(
                    'border-orange-9 flex size-6 items-center justify-center rounded-md border-2',
                    done && 'bg-orange-9 text-white'
                  )}
                >
                  {done ? '✓' : ''}
                </span>
              </Button>
              <span className="flex min-w-0 flex-1 flex-col">
                <strong
                  className={cn(
                    'font-body1-heading text-text-main truncate',
                    done && 'text-gray-8 line-through'
                  )}
                >
                  {block.title}
                </strong>
                <small className="font-caption-normal text-gray-9">
                  {day ? `${day.weekday}요일` : block.date.slice(5)} ·{' '}
                  {minuteLabel(block.startMin)}
                </small>
              </span>
              <span className="bg-gray-1 text-gray-10 rounded-pill font-caption-heading shrink-0 px-3 py-1">
                {SOURCE_LABEL[block.track]}
              </span>
            </li>
          );
        })}
      </ul>
      <Button
        variant="outlined"
        size="cta"
        aria-expanded={adding}
        data-testid="week-add-toggle"
        onClick={() => setAdding((value) => !value)}
        className="border-orange-9 text-orange-10 w-full border-dashed"
      >
        + 내가 할 일 넣기
      </Button>
      {adding && (
        <ScheduleSidePanel
          dayOptions={days.map((day) => ({
            key: day.key,
            label: `${day.weekday} ${day.month}/${day.date}`,
          }))}
          totals={totals}
          pending={mutations.create.isPending}
          onCreate={create}
        />
      )}
      {mutations.create.isError && (
        <p
          role="alert"
          data-testid="week-save-error"
          className="font-body2-heading text-system-warning"
        >
          저장하지 못했어요 · 쓰던 내용은 그대로 있어요. 다시 눌러 주세요.
        </p>
      )}
      <div
        className="gap-inline-gap shell:grid-cols-7 grid grid-cols-2"
        data-testid="week-days"
      >
        {days.map((day) => {
          const dayBlocks = blocks.filter((block) => block.date === day.key);
          return (
            <div
              key={day.key}
              data-testid="week-day"
              className={cn(
                'border-line-line1 rounded-card gap-inline-gap-xs p-content-gap flex min-h-24 flex-col border bg-white',
                day.key === todayKey && 'border-orange-9 border-2'
              )}
            >
              <b className="font-body2-heading text-text-main text-center">
                {day.weekday}
                <small className="font-caption-normal text-gray-9 block">
                  {day.month}/{day.date}
                </small>
              </b>
              {dayBlocks.map((block) => {
                const label = block.kind
                  ? KIND_LABEL[block.kind]
                  : SOURCE_LABEL[block.track];
                const href = blockDestination(block);
                const chip = (
                  <>
                    {label}
                    {isDone(block) && <span aria-hidden> ✓</span>}
                  </>
                );
                return href ? (
                  <Button
                    key={block.id}
                    variant="outlined"
                    size="chip"
                    onClick={() => go(block)}
                  >
                    {chip}
                  </Button>
                ) : (
                  <span
                    key={block.id}
                    className="bg-gray-1 text-gray-10 rounded-button font-caption-heading px-2 py-1 text-center"
                  >
                    {chip}
                  </span>
                );
              })}
              {dayBlocks.length === 0 && (
                <span className="font-caption-normal text-gray-8 text-center">
                  쉼
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
