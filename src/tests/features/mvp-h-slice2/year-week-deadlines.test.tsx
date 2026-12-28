import { WeekDeadlineSection } from '@/features/schedule/components/week-deadline-section';
import { weekDeadlines } from '@/features/schedule/model/week-deadlines';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  todos: [] as Array<{ id: number; title: string; status: string }>,
  isError: false,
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
  useTodayTasksQuery: () => query({ items: [] }),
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
