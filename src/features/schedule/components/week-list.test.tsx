import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WeekList } from './week-list';

const push = vi.fn();
const mutate = vi.fn();
const mocks = vi.hoisted(() => ({ blocks: [] as unknown[] }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useScheduleQuery: () => ({
    data: { blocks: mocks.blocks },
    isPending: false,
    isError: false,
  }),
  useScheduleMutations: () => ({
    create: { mutate: vi.fn(), isPending: false, isError: false },
  }),
}));
vi.mock('@/features/dashboard/hooks', () => ({
  useStudentTodosQuery: () => ({
    data: { items: [{ id: 9, status: 'TODO' }] },
  }),
  useUpdateTodo: () => ({ mutate, isPending: false }),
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
  it('T-WEEK-2 체크를 누르면 연결된 할 일을 완료로 바꾼다(저장 호출)', () => {
    render(<WeekList />);
    fireEvent.click(
      screen.getByRole('button', { name: '유형 연습 10문제 완료로 표시' })
    );
    expect(mutate).toHaveBeenCalledWith({
      id: 9,
      input: { status: 'DONE' },
    });
  });
  it('T-WEEK-3 "+ 내가 할 일 넣기" 를 누르면 시간표에 넣는 등록 칸이 펴진다', () => {
    render(<WeekList />);
    expect(screen.queryByText('시간표에 넣기')).toBeNull();
    fireEvent.click(screen.getByTestId('week-add-toggle'));
    expect(
      within(screen.getByTestId('week-list-view')).getByText('시간표에 넣기')
    ).toBeVisible();
  });
});
