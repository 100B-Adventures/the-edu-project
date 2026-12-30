'use client';

import { useTodayTasksQuery } from '@/features/app-shell/hooks/use-shell-queries';
import { useStudentTodosQuery } from '@/features/dashboard/hooks';
import { useScheduleQuery } from '@/features/schedule/hooks/use-schedule';
import { ScreenState } from '@/shared/components/screen-state';

import { weekDeadlines } from '../model/week-deadlines';

const toKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const slash = (iso: string) =>
  `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/** 연간 탭 칸 지도 아래 "이번 주 마감"(시안 today.html range=year). 줄은 읽기 전용이다. */
export const WeekDeadlineSection = () => {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const from = toKey(monday);
  const to = toKey(sunday);
  const schedule = useScheduleQuery(from, to);
  const todos = useStudentTodosQuery();
  const tasks = useTodayTasksQuery();
  const queries = [schedule, todos, tasks];
  // 셋이 다 온 뒤에만 줄을 그린다. 일부만 오면 이미 끝난 항목이 잠깐 보였다가 사라진다.
  const ready = queries.every((query) => query.data !== undefined);
  const rows = ready
    ? weekDeadlines({
        blocks: schedule.data?.blocks ?? [],
        todos: todos.data?.items ?? [],
        tasks: tasks.data?.items ?? [],
        today: toKey(now),
        weekEnd: to,
      })
    : [];
  // 받아 둔 줄이 있으면 다시 받기에 실패해도 보이고, 줄이 없을 때는 "없어요" 대신 실패를 알린다.
  const failed = rows.length === 0 && queries.some((query) => query.isError);

  return (
    <div
      className="gap-inline-gap flex flex-col"
      data-testid="year-week-deadlines"
    >
      <h3 className="font-headline2-heading text-text-main gap-inline-gap flex items-baseline">
        이번 주 마감
        <small className="font-caption-normal text-gray-8">
          {slash(from)} ~ {slash(to)}
        </small>
      </h3>
      {failed ? (
        <ScreenState
          status="error"
          error={{
            onRetry: () => {
              for (const query of queries)
                if (query.isError) void query.refetch();
            },
          }}
        />
      ) : !ready ? (
        <p
          role="status"
          className="font-body2-normal text-gray-9"
        >
          이번 주 마감을 불러오는 중이에요
        </p>
      ) : rows.length > 0 ? (
        <ul
          aria-label="이번 주 마감"
          className="gap-inline-gap flex flex-col"
        >
          {rows.map((row) => (
            <li
              key={row.key}
              className="border-line-line1 rounded-card font-body2-heading gap-content-gap flex items-center justify-between border bg-white px-3 py-2.5"
            >
              <span className="text-gray-12 min-w-0">{row.title}</span>
              <span className="text-odok-acc shrink-0">{row.dday}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body2-normal text-gray-9">
          이번 주에 마감할 일이 없어요.
        </p>
      )}
    </div>
  );
};
