'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
  useTodayReceivedQuery,
  useTodaySideQuery,
  useTodayTasksQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { WeeklyRetroCard } from '@/features/dashboard/components/student/weekly-retro-card';
import {
  useStudentTodosQuery,
  useUpdateTodo,
} from '@/features/dashboard/hooks';
import { useDailyProblemsQuery } from '@/features/dashboard/hooks/use-wrong-answer-query';
import { useReviewOverviewQuery } from '@/features/review/hooks/use-review';
import { ScheduleLegend } from '@/features/schedule/components/schedule-legend';
import { WeekSchedule } from '@/features/schedule/components/week-schedule';
import { YearSchedule } from '@/features/schedule/components/year-schedule';
import { useScheduleQuery } from '@/features/schedule/hooks/use-schedule';
import { ActionCard } from '@/shared/components/action-card/action-card';
import { ScreenState } from '@/shared/components/screen-state';
import { PageTitle } from '@/shared/components/ui/page-title';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { StatChip } from '@/shared/components/ui/stat-chip';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';

import {
  buildTodayTasks,
  pickTodayAction,
  tasksFromServer,
} from '../model/pick-today-action';
import { FocusNote } from './focus-note';
import { ReceivedList } from './received-list';
import { TodayProgramCard } from './today-program-card';
import { TodaySideCards } from './today-side-cards';
import { TodayTaskList } from './today-task-list';

type TodayTab = 'today' | 'week' | 'year';

/**
 * 수치표 D-01. 390 은 1열(안쪽 16·16·32, 간격 20), 1024~1279 는 본문 1fr : 오른쪽 290(간격 24, 안쪽 28·28·56),
 * 1280 이상은 최대 1240 에 1fr : 340(간격 40, 안쪽 32·40·64). 위쪽 맞춤.
 */
const TODAY_LAYOUT = [
  'max-w-odok-body mx-auto grid w-full grid-cols-1 items-start gap-5 px-4 pt-4 pb-8',
  'shell:grid-cols-[minmax(0,1fr)_var(--spacing-odok-aside)] shell:gap-6 shell:px-7 shell:pt-7 shell:pb-14',
  'odok-wide:grid-cols-[minmax(0,1fr)_var(--spacing-odok-aside-wide)] odok-wide:gap-10 odok-wide:px-10 odok-wide:pt-8 odok-wide:pb-16',
].join(' ');

/** 이번 주(시간표)는 시안 plan.html 의 바깥 틀(안쪽 위 16·좌우 28·아래 64, 간격 16)을 따른다. */
const WEEK_LAYOUT =
  'max-w-odok-body mx-auto grid w-full grid-cols-1 items-start gap-4 px-3 pt-2.5 pb-24 shell:px-7 shell:pt-4 shell:pb-16';

/** 내 학습의 오늘·이번 주·연간을 같은 주소에서 전환한다. */
export const TodayPage = () => {
  const reviewEnabled = isMvpHSliceEnabled();
  const todosQuery = useStudentTodosQuery();
  const reviewQuery = useReviewOverviewQuery('curve', reviewEnabled);
  const problemsQuery = useDailyProblemsQuery();
  const messagesQuery = useTodayReceivedQuery();
  const serverTasksQuery = useTodayTasksQuery();
  const stageChip = useTodaySideQuery().data?.stageChip;
  const updateTodo = useUpdateTodo();
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [tab, setTab] = useState<TodayTab>('today');
  const defaultApplied = useRef(false);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const defaultScopeQuery = useScheduleQuery(today, today);

  useEffect(() => {
    if (defaultApplied.current || !defaultScopeQuery.data) return;
    defaultApplied.current = true;
    const kind = defaultScopeQuery.data.defaultScope.kind;
    setTab(kind === 'WEEK' ? 'week' : kind === 'GOAL' ? 'year' : 'today');
  }, [defaultScopeQuery.data]);

  const action = useMemo(
    () =>
      pickTodayAction({
        todos: todosQuery.data?.items ?? [],
        reviewEnabled,
        reviewDueCount: reviewQuery.data?.curve?.dueNow ?? 0,
        firstProblem: problemsQuery.data?.items[0] ?? null,
      }),
    [todosQuery.data, reviewEnabled, reviewQuery.data, problemsQuery.data]
  );

  const tasks = useMemo(() => {
    const server = serverTasksQuery.data;
    if (server && server.items.length > 0) return tasksFromServer(server.items);
    return buildTodayTasks({
      todos: todosQuery.data?.items ?? [],
      reviewEnabled,
      reviewDueCount: reviewQuery.data?.curve?.dueNow ?? 0,
      firstProblem: problemsQuery.data?.items[0] ?? null,
    });
  }, [
    serverTasksQuery.data,
    todosQuery.data,
    reviewEnabled,
    reviewQuery.data,
    problemsQuery.data,
  ]);
  const completeTodo = (id: number) => {
    setPendingId(id);
    updateTodo.mutate(
      { id, input: { status: 'DONE' } },
      { onSettled: () => setPendingId(null) }
    );
  };

  const status = todosQuery.isError
    ? 'error'
    : todosQuery.isPending
      ? 'loading'
      : 'ready';
  const serverCounts = serverTasksQuery.data?.counts;
  const total = serverCounts?.total ?? todosQuery.data?.totalCount ?? 0;
  const done = serverCounts?.done ?? todosQuery.data?.doneCount ?? 0;

  return (
    <div
      className={tab === 'week' ? WEEK_LAYOUT : TODAY_LAYOUT}
      data-testid="today-page"
    >
      <header
        className={`gap-content-gap col-span-full flex flex-wrap items-end ${tab === 'week' ? 'justify-start' : 'justify-between'}`}
      >
        <div className="gap-content-gap flex flex-wrap items-center">
          <PageTitle>내 학습</PageTitle>
          {stageChip && (
            <span
              data-testid="stage-chip"
              className="border-orange-9 text-orange-11 rounded-card min-h-chip-min font-body2-heading inline-flex items-center border px-4"
            >
              {stageChip.label}
            </span>
          )}
        </div>
        {tab === 'week' && <ScheduleLegend className="shell:ml-auto" />}
      </header>
      <div
        className={`gap-block-gap flex min-w-0 flex-col ${tab === 'week' ? 'col-span-full' : ''}`}
      >
        {/* 시안 plan.html: 이번 주는 받은 것 띠 없이 시간표만 둔다. 오늘·연간에서는 그대로 보인다. */}
        {tab !== 'week' && (
          <ReceivedList
            items={messagesQuery.data ?? []}
            isError={messagesQuery.isError}
            onRetry={() => messagesQuery.refetch()}
          />
        )}
        {SHELL_CAPABILITIES.schedule && (
          <SegmentedTabs
            ariaLabel="학습 기간"
            variant="segment"
            items={[
              { id: 'today', label: '오늘' },
              { id: 'week', label: '이번 주' },
              { id: 'year', label: '연간' },
            ]}
            value={tab}
            onChange={(id) => setTab(id as TodayTab)}
          />
        )}
        {tab === 'today' && (
          <>
            <ScreenState
              status={status}
              error={{ onRetry: () => todosQuery.refetch() }}
            >
              {tasks.length > 0 ? (
                <TodayTaskList
                  tasks={tasks}
                  total={total}
                  done={done}
                  dayNo={serverTasksQuery.data?.dayNo}
                  dueAt={serverTasksQuery.data?.dueAt}
                  dueKind={serverTasksQuery.data?.dueKind}
                  pendingId={pendingId}
                  onComplete={completeTodo}
                />
              ) : (
                <ActionCard
                  eyebrow="오늘 할 일 하나"
                  title={action.title}
                  subtitle={action.subtitle}
                  cta={{
                    label: action.cta.label,
                    href: action.cta.href,
                    disabled: pendingId !== null,
                    onClick:
                      action.cta.todoId === undefined
                        ? undefined
                        : () => {
                            const id = action.cta.todoId as number;
                            setPendingId(id);
                            updateTodo.mutate(
                              { id, input: { status: 'DONE' } },
                              { onSettled: () => setPendingId(null) }
                            );
                          },
                  }}
                />
              )}
              {tasks.length === 0 && total > 0 && (
                <div className="gap-content-gap flex flex-wrap">
                  <StatChip
                    label="이번 주 할 일"
                    value={`${done}/${total}`}
                    tone="brand"
                  />
                </div>
              )}
            </ScreenState>
          </>
        )}
        {tab === 'week' && <WeekSchedule />}
        {tab === 'year' && <YearSchedule />}
      </div>
      {tab !== 'week' && (
        <aside className="gap-block-gap flex min-w-0 flex-col">
          {SHELL_CAPABILITIES.program && <TodayProgramCard />}
          <TodaySideCards
            onChangeGoal={() => setTab('year')}
            done={done}
            total={total}
          />
          <FocusNote />
          <WeeklyRetroCard />
        </aside>
      )}
    </div>
  );
};
