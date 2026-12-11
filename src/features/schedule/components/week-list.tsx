'use client';

import { useMemo, useState } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { useTodayTasksQuery } from '@/features/app-shell/hooks/use-shell-queries';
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
import { useProgramBuffer } from '@/features/schedule/hooks/use-program-buffer';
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
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const SOURCE_LABEL = {
  TEACHER: '선생님',
  SELF: '내가 넣음',
  ACADEMY: '학원·인강',
  PROGRAM: '58일 자동',
} as const;

/** 일정 블록에 없지만 오늘 탭에는 있는 할 일(58일 자동·선생님·내가 넣음). 이번 주 목록이 오늘 탭과 같은 자료를 보이게 한다(N-10, AC-84b). */
type ExtraRow = {
  key: string;
  title: string;
  badge: keyof typeof SOURCE_LABEL;
  /** 날짜를 아는 줄(오늘 할 일)이면 그 날짜, 이번 주 할 일처럼 요일이 없으면 null. */
  date: string | null;
  done: boolean;
  todoId: number | null;
};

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
  const tasksQuery = useTodayTasksQuery();
  const updateTodo = useUpdateTodo();
  const createTodo = useCreateTodo();
  const buffer = useProgramBuffer();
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
  const extraRows = useMemo<ExtraRow[]>(() => {
    const blockTodoIds = new Set(
      blocks.map((block) => block.todoId).filter((id) => id !== null)
    );
    const rows: ExtraRow[] = [];
    const shown = new Set<number>();
    for (const item of tasksQuery.data?.items ?? []) {
      const raw = item.link.params?.todoId;
      const todoId = typeof raw === 'number' ? raw : null;
      if (todoId !== null && blockTodoIds.has(todoId)) continue;
      if (todoId !== null) shown.add(todoId);
      rows.push({
        key: `task-${item.id}`,
        title: item.title,
        badge: item.from
          ? 'TEACHER'
          : item.kind === 'TODO'
            ? 'SELF'
            : 'PROGRAM',
        date: todayKey,
        done: item.status === 'DONE',
        todoId,
      });
    }
    for (const todo of todosQuery.data?.items ?? []) {
      if (blockTodoIds.has(todo.id) || shown.has(todo.id)) continue;
      rows.push({
        key: `todo-${todo.id}`,
        title: todo.title,
        badge: todo.assignerRole === 'TEACHER' ? 'TEACHER' : 'SELF',
        date: null,
        done: todo.status === 'DONE',
        todoId: todo.id,
      });
    }
    return rows;
  }, [blocks, tasksQuery.data, todosQuery.data, todayKey]);
  /** 줄 완료 여부: 할 일 상태를 알면 그것이 우선이다(체크를 눌러 바꾼 직후 오늘 할 일 줄 조회는 아직 낡았다). */
  const isRowDone = (row: ExtraRow) =>
    row.todoId !== null && todoStatus.has(row.todoId)
      ? todoStatus.get(row.todoId) === 'DONE'
      : row.done;
  const doneCount =
    blocks.filter(isDone).length + extraRows.filter(isRowDone).length;
  const totalCount = blocks.length + extraRows.length;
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
  /** 체크를 다시 누르면 끈다(A067, 시안 today.html:208 켜짐·꺼짐). 포인트는 서버가 처음 한 번만 준다. */
  const reopen = (todoId: number) =>
    updateTodo.mutate({ id: todoId, input: { status: 'TODO' } });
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
          {totalCount}개 중 {doneCount}개 완료
        </small>
      </div>
      {query.isError && (
        <ScreenState
          status="error"
          error={{ onRetry: () => query.refetch() }}
        />
      )}
      {!query.isPending && !query.isError && totalCount === 0 && (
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
          const doneByTodo =
            block.todoId !== null && todoStatus.get(block.todoId) === 'DONE';
          const canCheck = done
            ? doneByTodo
            : block.todoId !== null || block.track === 'SELF';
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
                aria-label={`${block.title} ${done ? '완료 해제' : '완료로 표시'}`}
                aria-pressed={done}
                disabled={!canCheck || checking || updateTodo.isPending}
                onClick={() =>
                  done && block.todoId !== null
                    ? reopen(block.todoId)
                    : void complete(block)
                }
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
        {extraRows.map((row) => {
          const rowDone = isRowDone(row);
          return (
            <li
              key={row.key}
              data-testid="week-item"
              className={cn(
                'border-line-line1 rounded-card min-h-touch-min gap-content-gap p-card-pad flex items-center border bg-white',
                rowDone && 'bg-gray-1'
              )}
            >
              <Button
                variant="unstyled"
                size="none"
                aria-label={`${row.title} ${rowDone ? '완료 해제' : '완료로 표시'}`}
                aria-pressed={rowDone}
                disabled={row.todoId === null || updateTodo.isPending}
                onClick={() =>
                  updateTodo.mutate({
                    id: row.todoId as number,
                    input: { status: rowDone ? 'TODO' : 'DONE' },
                  })
                }
                className="min-h-touch-min min-w-touch-min flex shrink-0 items-center justify-center"
              >
                <span
                  className={cn(
                    'border-orange-9 flex size-6 items-center justify-center rounded-md border-2',
                    rowDone && 'bg-orange-9 text-white'
                  )}
                >
                  {rowDone ? '✓' : ''}
                </span>
              </Button>
              <span className="flex min-w-0 flex-1 flex-col">
                <strong
                  className={cn(
                    'font-body1-heading text-text-main truncate',
                    rowDone && 'text-gray-8 line-through'
                  )}
                >
                  {row.title}
                </strong>
                <small className="font-caption-normal text-gray-9">
                  {row.date
                    ? `${weekdayOf(row.date)?.weekday ?? ''}요일`
                    : '이번 주'}
                </small>
              </span>
              <span className="bg-gray-1 text-gray-10 rounded-pill font-caption-heading shrink-0 px-3 py-1">
                {SOURCE_LABEL[row.badge]}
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
              {extraRows
                .filter((row) => row.date === day.key)
                .map((row) => (
                  <span
                    key={row.key}
                    className="bg-gray-1 text-gray-10 rounded-button font-caption-heading px-2 py-1 text-center"
                  >
                    {SOURCE_LABEL[row.badge]}
                    {isRowDone(row) && <span aria-hidden> ✓</span>}
                  </span>
                ))}
              {buffer &&
                buffer.coupons > 0 &&
                buffer.missedDates.has(day.key) && (
                  <Link
                    href={PRIVATE.DASHBOARD.PROGRAM}
                    data-testid="week-buffer-chip"
                    className="border-orange-9 text-orange-10 rounded-button font-caption-heading min-h-chip-min flex items-center justify-center border px-2 py-1 text-center"
                  >
                    버퍼로 다시
                  </Link>
                )}
              {dayBlocks.length === 0 &&
                !extraRows.some((row) => row.date === day.key) &&
                !(
                  buffer &&
                  buffer.coupons > 0 &&
                  buffer.missedDates.has(day.key)
                ) && (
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
