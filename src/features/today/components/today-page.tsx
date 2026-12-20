'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
  useTodayReceivedQuery,
  useTodaySideQuery,
  useTodayTasksQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { WeeklyRetroCard } from '@/features/dashboard/components/student/weekly-retro-card';
import {
  useStudentTodosQuery,
  useUpdateTodo,
} from '@/features/dashboard/hooks';
import { useDailyProblemsQuery } from '@/features/dashboard/hooks/use-wrong-answer-query';
import { useReviewOverviewQuery } from '@/features/review/hooks/use-review';
import { ScheduleLegend } from '@/features/schedule/components/schedule-legend';
import { WeekList } from '@/features/schedule/components/week-list';
import { WeekSchedule } from '@/features/schedule/components/week-schedule';
import { YearSchedule } from '@/features/schedule/components/year-schedule';
import { useScheduleQuery } from '@/features/schedule/hooks/use-schedule';
import { TutorialResumeCard } from '@/features/tutorial/components/tutorial-resume-card';
import { ActionCard } from '@/shared/components/action-card/action-card';
import { ScreenState } from '@/shared/components/screen-state';
import { useOnline } from '@/shared/components/screen-state/use-online';
import { PageTitle } from '@/shared/components/ui/page-title';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { StatChip } from '@/shared/components/ui/stat-chip';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';
import axios from 'axios';

import { blocksAsTodayTasks } from '../model/blocks-as-tasks';
import { fallbackDueAt } from '../model/due-fallback';
import {
  buildTodayTasks,
  pickTodayAction,
  tasksFromServer,
} from '../model/pick-today-action';
import { stageChipLabel } from '../model/stage-chip';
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

/** 내 학습의 오늘·이번 주·연간을 같은 주소에서 전환한다. */
export const TodayPage = () => {
  const reviewEnabled = isMvpHSliceEnabled();
  const todosQuery = useStudentTodosQuery();
  const reviewQuery = useReviewOverviewQuery('curve', reviewEnabled);
  const problemsQuery = useDailyProblemsQuery();
  const messagesQuery = useTodayReceivedQuery();
  const serverTasksQuery = useTodayTasksQuery();
  const track = useShellTrackQuery(true).data?.track;
  const stageChip = stageChipLabel(
    useTodaySideQuery().data?.stageChip?.label,
    track
  );
  const updateTodo = useUpdateTodo();
  const online = useOnline();
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [tab, setTab] = useState<TodayTab>('today');
  // 연간 탭은 페이지 오른쪽 칸에 '다가오는 시험'·'연간 계획' 카드를 둔다(시안 plan.html view=year). 원래 오른쪽 칸 내용은 히트맵 아래로 내려간다.
  const [asideSlot, setAsideSlot] = useState<HTMLElement | null>(null);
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

  const todayBlocks = defaultScopeQuery.data?.blocks;
  /** 오늘 요일 칸에 넣은 시간표 줄(M41). 이미 할 일 줄로 올라온 것은 빼고 뒤에 붙인다. */
  const blockTasks = useMemo(() => {
    const shown = new Set<number>();
    for (const item of serverTasksQuery.data?.items ?? []) {
      const id = item.link.params?.todoId;
      if (typeof id === 'number') shown.add(id);
    }
    const doneIds = new Set(
      (todosQuery.data?.items ?? [])
        .filter((todo) => todo.status === 'DONE')
        .map((todo) => todo.id)
    );
    return blocksAsTodayTasks(todayBlocks ?? [], shown, doneIds);
  }, [todayBlocks, serverTasksQuery.data, todosQuery.data]);

  const baseTasks = useMemo(() => {
    const server = serverTasksQuery.data;
    if (server && server.items.length > 0)
      return tasksFromServer(server.items, { track });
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
    track,
  ]);
  const tasks = useMemo(
    () => [...baseTasks, ...blockTasks],
    [baseTasks, blockTasks]
  );
  const completeTodo = (id: number) => {
    setPendingId(id);
    updateTodo.mutate(
      { id, input: { status: 'DONE' } },
      { onSettled: () => setPendingId(null) }
    );
  };

  // 시안 E-C3: 403 은 역할·트랙 안내로, 남의 것은 404 처럼 존재를 숨긴다.
  const forbidden =
    axios.isAxiosError(todosQuery.error) &&
    todosQuery.error.response?.status === 403;
  const status = forbidden
    ? 'forbidden'
    : todosQuery.isError
      ? 'error'
      : todosQuery.isPending
        ? 'loading'
        : 'ready';
  const serverCounts = serverTasksQuery.data?.counts;
  const total =
    (serverCounts?.total ?? todosQuery.data?.totalCount ?? 0) +
    blockTasks.length;
  const done =
    (serverCounts?.done ?? todosQuery.data?.doneCount ?? 0) +
    blockTasks.filter((task) => task.done).length;

  const todayActionCard = (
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
  );

  const sideCards = (
    <>
      {!online && (
        <p
          role="status"
          data-testid="today-offline-band"
          className="rounded-card bg-gray-1 text-gray-9 font-body2-normal p-card-pad"
        >
          쓰던 회고는 이 기기에 남아 있어요 · 연결되면 저장돼요
        </p>
      )}
      {SHELL_CAPABILITIES.program && <TodayProgramCard />}
      <TodaySideCards
        onChangeGoal={() => setTab('year')}
        done={done}
        total={total}
      />
      <FocusNote />
      <WeeklyRetroCard />
    </>
  );

  return (
    <div
      className={TODAY_LAYOUT}
      data-testid="today-page"
      data-odok-white
    >
      <header className="gap-content-gap col-span-full flex flex-wrap items-end justify-between">
        <div className="gap-content-gap flex flex-wrap items-center">
          <PageTitle>내 학습</PageTitle>
          {stageChip && (
            <span
              data-testid="stage-chip"
              className="border-orange-9 text-orange-11 rounded-card min-h-chip-min font-body2-heading inline-flex items-center border px-4"
            >
              {stageChip}
            </span>
          )}
        </div>
        {tab !== 'today' && <ScheduleLegend className="shell:ml-auto" />}
      </header>
      <TutorialResumeCard />
      <div className="gap-block-gap flex min-w-0 flex-col">
        {/* 시안 v3.1.9 today.html: 탭은 가운데 영역만 바꾼다. 받은 것·오른쪽 카드는 오늘·이번 주·연간 모두 남는다(D7-02). */}
        <ReceivedList
          items={messagesQuery.data ?? []}
          isError={messagesQuery.isError}
          error={messagesQuery.error}
          isLoading={messagesQuery.isPending}
          onRetry={() => messagesQuery.refetch()}
        />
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
              forbidden={{
                description:
                  '58일 프로그램 학생 화면이에요. 남의 노트·주문은 있는지도 알려 주지 않아요.',
              }}
              error={{ onRetry: () => todosQuery.refetch() }}
            >
              {tasks.length > 0 ? (
                <TodayTaskList
                  tasks={tasks}
                  total={total}
                  done={done}
                  dayNo={serverTasksQuery.data?.dayNo}
                  // 서버가 마감을 안 주는 학생(무료·1:1)에게도 시안처럼 마감을 보인다(무료=일요일 23:59, 그 밖=오늘 23:59).
                  dueAt={serverTasksQuery.data?.dueAt ?? fallbackDueAt(track)}
                  dueKind={serverTasksQuery.data?.dueKind}
                  pendingId={pendingId}
                  onComplete={completeTodo}
                />
              ) : (
                todayActionCard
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
            {/* 시안 E-TDY-1: 받은 것·할 일·회고는 칸마다 독립이라 어느 한 조회가 실패해도 "오늘 할 일 하나" 카드는 뜬다. */}
            {(status === 'error' ||
              (messagesQuery.isError && tasks.length > 0)) &&
              todayActionCard}
          </>
        )}
        {tab === 'week' && (
          <>
            <WeekList />
            {/* 시안 plan.html(day.plan): 7일 시간표 격자 + 내 할 일 등록 + 이번 주 배분. 격자 칸은 눌러 해당 노트로 간다(today.html:173). */}
            <WeekSchedule navigateBlocks />
          </>
        )}
        {tab === 'year' && (
          <>
            <YearSchedule
              asideSlot={asideSlot}
              progress={{
                dayNo: serverTasksQuery.data?.dayNo,
                total,
                done,
              }}
            />
            <div
              className="gap-block-gap flex min-w-0 flex-col"
              data-testid="year-moved-side"
            >
              {sideCards}
            </div>
          </>
        )}
      </div>
      {/* 시안 .side2: 1024 이상에서 위 88px 에 붙어 본문을 내려도 오른쪽 카드가 따라온다. */}
      <aside className="gap-block-gap shell:sticky shell:top-odok-aside-top flex min-w-0 flex-col">
        {tab === 'year' ? <div ref={setAsideSlot} /> : sideCards}
      </aside>
    </div>
  );
};
