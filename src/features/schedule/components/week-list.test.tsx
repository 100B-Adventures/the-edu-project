import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WeekList } from './week-list';

const push = vi.fn();
const mutate = vi.fn();
const mutateAsync = vi.fn().mockResolvedValue({});
const createTodoAsync = vi.fn().mockResolvedValue({ id: 77 });
const updateBlockAsync = vi.fn().mockResolvedValue({});
const mocks = vi.hoisted(() => ({
  blocks: [] as unknown[],
  tasks: [] as unknown[],
  todoStatus: 'TODO' as 'TODO' | 'DONE',
  buffer: null as null | { coupons: number; missedDates: Set<string> },
}));

vi.mock('@/features/schedule/hooks/use-program-buffer', () => ({
  useProgramBuffer: () => mocks.buffer,
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useScheduleQuery: () => ({
    data: { blocks: mocks.blocks },
    isPending: false,
    isError: false,
  }),
  useScheduleMutations: () => ({
    create: { mutate: vi.fn(), isPending: false, isError: false },
    update: { mutateAsync: updateBlockAsync, isPending: false },
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useTodayTasksQuery: () => ({ data: { items: mocks.tasks } }),
}));
vi.mock('@/features/dashboard/hooks', () => ({
  useStudentTodosQuery: () => ({
    data: { items: [{ id: 9, status: mocks.todoStatus }] },
  }),
  useUpdateTodo: () => ({ mutate, mutateAsync, isPending: false }),
  useCreateTodo: () => ({ mutateAsync: createTodoAsync, isPending: false }),
}));

const today = new Date();
const key = (offset: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() - (d.getDay() || 7) + 1 + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const block = (id: number, over: Record<string, unknown>) => ({
  id,
  date: key(0),
  startMin: 1260,
  endMin: 1320,
  track: 'SELF',
  title: `할 일 ${id}`,
  plannedMinutes: 60,
  actualMinutes: 0,
  todoId: null,
  treeNodeId: null,
  kind: 'CONCEPT_NOTE',
  ...over,
});

describe('내 학습 이번 주(시안 3.1.9 today.html#range=week, AC-84b)', () => {
  beforeEach(() => {
    mocks.blocks = [
      block(1, { track: 'TEACHER', todoId: 9, title: '유형 연습 10문제' }),
      block(2, { actualMinutes: 60, title: '개념노트 1쪽' }),
    ];
    mocks.tasks = [];
    mocks.todoStatus = 'TODO';
    mocks.buffer = null;
    mutate.mockClear();
    push.mockClear();
  });
  it('T-WEEK-1 주간 목록 항목에 출처 배지가 붙고 요일 일곱 칸이 있다', () => {
    render(<WeekList />);
    expect(screen.getByText('이번 주 시간표')).toBeVisible();
    expect(screen.getByText('선생님')).toBeVisible();
    expect(screen.getByText('내가 넣음')).toBeVisible();
    expect(screen.getAllByTestId('week-day')).toHaveLength(7);
    expect(screen.getByText('2개 중 1개 완료')).toBeVisible();
  });
  it('T-WEEK-2 체크를 누르면 연결된 할 일을 완료로 바꾼다(저장 호출)', async () => {
    render(<WeekList />);
    fireEvent.click(
      screen.getByRole('button', { name: '유형 연습 10문제 완료로 표시' })
    );
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        id: 9,
        input: { status: 'DONE' },
      })
    );
  });
  it('T-WEEK-4 직접 넣은 줄(할 일 없음)도 체크할 수 있다: 할 일을 만들어 이어 붙이고 완료로 바꾼다(A067)', async () => {
    mocks.blocks = [block(3, { title: '내가 넣은 복습' })];
    render(<WeekList />);
    const check = screen.getByRole('button', {
      name: '내가 넣은 복습 완료로 표시',
    });
    expect(check).toBeEnabled();
    fireEvent.click(check);
    await waitFor(() =>
      expect(mutateAsync).toHaveBeenCalledWith({
        id: 77,
        input: { status: 'DONE' },
      })
    );
    expect(createTodoAsync).toHaveBeenCalledWith({ title: '내가 넣은 복습' });
    expect(updateBlockAsync.mock.calls[0]?.[0].input.todoId).toBe(77);
  });
  it('T-WEEK-3 "+ 내가 할 일 넣기" 를 누르면 시간표에 넣는 등록 칸이 펴진다', () => {
    render(<WeekList />);
    expect(screen.queryByText('시간표에 넣기')).toBeNull();
    fireEvent.click(screen.getByTestId('week-add-toggle'));
    expect(
      within(screen.getByTestId('week-list-view')).getByText('시간표에 넣기')
    ).toBeVisible();
  });
  it('T-WEEK-5 오늘 탭에 있는 할 일(58일 자동·선생님)이 이번 주 목록에도 보인다(N-10)', () => {
    mocks.blocks = [];
    mocks.tasks = [
      {
        id: 't1',
        kind: 'PRACTICE_SET',
        title: '수와 식 5문제',
        status: 'TODO',
        link: { type: 'CHALLENGE', params: {} },
      },
      {
        id: 't2',
        kind: 'TODO',
        title: '선생님 숙제',
        status: 'TODO',
        from: { name: '조' },
        link: { type: 'TODO_DONE', params: { todoId: 9 } },
      },
    ];
    render(<WeekList />);
    expect(screen.getAllByTestId('week-item')).toHaveLength(2);
    expect(screen.getAllByText('58일 자동').length).toBeGreaterThan(0);
    expect(screen.getAllByText('선생님').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('week-empty')).toBeNull();
    expect(screen.getByText('2개 중 0개 완료')).toBeVisible();
  });
  it('T-WEEK-6 끝낸 줄의 체크를 다시 누르면 대기로 되돌린다(A067, 시안 켜짐·꺼짐)', () => {
    mocks.todoStatus = 'DONE';
    render(<WeekList />);
    const check = screen.getByRole('button', {
      name: '유형 연습 10문제 완료 해제',
    });
    expect(check).toBeEnabled();
    fireEvent.click(check);
    expect(mutate).toHaveBeenCalledWith({
      id: 9,
      input: { status: 'TODO' },
    });
  });
  it('T-WEEK-7 못 한 날 칸에 쿠폰이 있으면 "버퍼로 다시" 가 58일 진행으로 간다(M87)', () => {
    mocks.buffer = { coupons: 1, missedDates: new Set([key(1)]) };
    render(<WeekList />);
    const chip = screen.getByTestId('week-buffer-chip');
    expect(chip).toHaveTextContent('버퍼로 다시');
    expect(chip).toHaveAttribute('href', '/dashboard/student/program');
  });
  it('T-WEEK-8 쿠폰이 없으면 "버퍼로 다시" 가 없다(M87 거절)', () => {
    mocks.buffer = { coupons: 0, missedDates: new Set([key(1)]) };
    render(<WeekList />);
    expect(screen.queryByTestId('week-buffer-chip')).toBeNull();
  });
});
