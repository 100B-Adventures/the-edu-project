import { WeekDeadlineSection } from '@/features/schedule/components/week-deadline-section';
import { weekDeadlines } from '@/features/schedule/model/week-deadlines';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  todos: [] as Array<{ id: number; title: string; status: string }>,
  isError: false,
  tasksLoading: false,
}));
const query = (data: unknown) => ({
  data,
  isPending: false,
  isError: state.isError,
  refetch: vi.fn(),
});

vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useScheduleQuery: () => query({ blocks: [] }),
}));
vi.mock('@/features/dashboard/hooks', () => ({
  useStudentTodosQuery: () => query({ items: state.todos }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useTodayTasksQuery: () =>
    state.tasksLoading
      ? { ...query(undefined), isPending: true }
      : query({ items: [] }),
}));

const block = (id: number, date: string, todoId: number | null = null) => ({
  id,
  date,
  title: `블록 ${id}`,
  todoId,
  plannedMinutes: 30,
  actualMinutes: 0,
});

describe('연간 이번 주 마감', () => {
  beforeEach(() => {
    state.todos = [];
    state.isError = false;
    state.tasksLoading = false;
  });
  afterEach(() => vi.useRealTimers());

  const linked = { id: 7, title: '할 일 7', status: 'TODO' };
  const filledBlock = { ...block(1, '2026-12-29', 7), actualMinutes: 30 };
  const taskFor7 = (status: string) => ({
    id: 't7',
    title: '오늘 7',
    status,
    link: { params: { todoId: 7 } },
  });
  const run = (
    blocks: ReturnType<typeof block>[],
    tasks: ReturnType<typeof taskFor7>[]
  ) =>
    weekDeadlines({
      today: '2026-12-29',
      weekEnd: '2027-01-03',
      blocks,
      todos: [linked],
      tasks,
    }).map((row) => row.title);

  it('T-SCH-W5 시간을 다 채운 줄의 할 일은 TODO 여도 마감이 아니다(오늘 할 일 줄이 있든 없든)', () => {
    expect(run([filledBlock], [taskFor7('TODO')])).toEqual([]);
    expect(run([filledBlock], [])).toEqual([]);
  });

  it('T-SCH-W6 같은 할 일의 안 끝난 다른 줄은 보인다', () => {
    expect(
      run([filledBlock, block(2, '2026-12-31', 7)], [taskFor7('TODO')])
    ).toEqual(['블록 2']);
  });

  it('T-SCH-W7 할 일을 다시 TODO 로 돌리면 오늘 할 일 줄이 아직 DONE 이어도 마감이다', () => {
    expect(run([], [taskFor7('DONE')])).toEqual(['오늘 7']);
  });

  it('T-SCH-W8 일요일: 주 범위는 그 일요일까지고 그날 마감은 D-day', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 3, 23, 0));
    state.todos = [{ id: 1, title: '개념노트 1쪽', status: 'TODO' }];
    render(<WeekDeadlineSection />);

    expect(
      screen.getByRole('heading', { name: '이번 주 마감 12/28 ~ 1/3' })
    ).toBeVisible();
    expect(screen.getByRole('listitem')).toHaveTextContent('개념노트 1쪽D-day');
  });

  it('T-SCH-W9 셋 중 하나라도 안 왔으면 불러오는 중이고 줄을 그리지 않는다', () => {
    state.todos = [{ id: 1, title: '개념노트 1쪽', status: 'TODO' }];
    state.tasksLoading = true;
    render(<WeekDeadlineSection />);

    expect(screen.getByRole('status')).toHaveTextContent('불러오는 중');
    expect(screen.queryByRole('listitem')).toBeNull();
    expect(screen.queryByText('이번 주에 마감할 일이 없어요.')).toBeNull();
  });

  it('T-SCH-W1 안 끝난 것만 가까운 순 3줄, 겹친 할 일은 한 번', () => {
    const rows = weekDeadlines({
      today: '2026-12-29',
      weekEnd: '2027-01-03',
      blocks: [
        block(1, '2026-12-31', 7),
        block(2, '2026-12-28'),
        block(3, '2026-12-30'),
      ],
      todos: [
        { id: 7, title: '할 일 7', status: 'TODO' },
        { id: 8, title: '할 일 8', status: 'DONE' },
        { id: 9, title: '할 일 9', status: 'TODO' },
      ],
      tasks: [
        {
          id: 't7',
          title: '오늘 7',
          status: 'TODO',
          link: { params: { todoId: 7 } },
        },
        { id: 't1', title: '오늘 개념노트', status: 'TODO', link: {} },
      ],
    });

    expect(rows.map((row) => [row.title, row.dday])).toEqual([
      ['오늘 개념노트', 'D-day'],
      ['블록 3', 'D-1'],
      ['블록 1', 'D-2'],
    ]);
  });

  it('T-SCH-W2 채움: 제목·주 범위·D-day 줄', () => {
    state.todos = [{ id: 1, title: '개념노트 1쪽', status: 'TODO' }];
    render(<WeekDeadlineSection />);

    expect(
      screen.getByRole('heading', { name: /이번 주 마감 \d+\/\d+ ~ \d+\/\d+/ })
    ).toBeVisible();
    const list = within(screen.getByRole('list', { name: '이번 주 마감' }));
    expect(list.getByRole('listitem')).toHaveTextContent(/개념노트 1쪽D-/);
  });

  it('T-SCH-W3 마감이 없으면 짧은 빈 문구', () => {
    render(<WeekDeadlineSection />);

    expect(screen.getByText('이번 주에 마감할 일이 없어요.')).toBeVisible();
  });

  it('T-SCH-W4 못 읽으면 없다고 말하지 않는다', () => {
    state.isError = true;
    render(<WeekDeadlineSection />);

    expect(screen.queryByText('이번 주에 마감할 일이 없어요.')).toBeNull();
  });
});
