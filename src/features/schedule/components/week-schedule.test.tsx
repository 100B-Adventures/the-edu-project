import { WeekSchedule } from '@/features/schedule/components/week-schedule';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  blocks: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/features/schedule/hooks/use-schedule', () => ({
  useScheduleQuery: () => ({
    data: {
      blocks: mocks.blocks,
      defaultScope: { kind: 'WEEK', until: '2026-11-29' },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useScheduleMutations: () => ({
    create: { mutate: vi.fn(), isPending: false },
    remove: { mutate: vi.fn() },
  }),
}));

describe('WeekSchedule 1024 7열 계약', () => {
  beforeEach(() => {
    mocks.blocks = [];
  });

  it('T-MVPH-WEEK-1 토요일·일요일까지 고정폭 없이 한 화면 7열로 줄어든다', () => {
    render(<WeekSchedule />);

    const viewport = screen.getByTestId('week-grid');
    const grid = within(viewport).getByTestId('week-grid-columns');
    expect(grid).toHaveClass('shell:w-full', 'shell:min-w-0', 'grid-cols-7');
    expect(within(grid).getAllByRole('article')).toHaveLength(7);
    within(grid)
      .getAllByRole('article')
      .forEach((day) =>
        expect(day).toHaveClass('shell:w-auto', 'shell:min-w-0')
      );
    expect(screen.getByLabelText('시간표 트랙 범례')).toHaveTextContent(
      '선생님학원혼자'
    );
    expect(screen.getByText('첫 할 일을 등록해 보세요')).toBeVisible();
  });

  it('T-SCH-6 네 개가 겹치면 세 번째 노출 블록에 접힌 개수를 표시한다', () => {
    const monday = new Date();
    const day = monday.getDay() || 7;
    monday.setDate(monday.getDate() - day + 1);
    const date = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
    mocks.blocks = [1, 2, 3, 4].map((id) => ({
      id,
      date,
      startMin: 600 + id,
      endMin: 720,
      track: 'SELF',
      title: `겹침 ${id}`,
      plannedMinutes: 119 - id,
      actualMinutes: 0,
      todoId: null,
      treeNodeId: null,
    }));

    render(<WeekSchedule />);

    expect(screen.getByText('+1')).toBeVisible();
    expect(screen.queryByText('겹침 4')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('overlap-group')[0]).toHaveClass(
      'grid-cols-3'
    );
  });

  it('T-SCH-6b 시간이 겹치지 않는 네 블록은 접지 않고 모두 보여 준다', () => {
    const monday = new Date();
    const day = monday.getDay() || 7;
    monday.setDate(monday.getDate() - day + 1);
    const date = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
    mocks.blocks = [1, 2, 3, 4].map((id) => ({
      id,
      date,
      startMin: 480 + id * 90,
      endMin: 540 + id * 90,
      track: 'SELF',
      title: `독립 ${id}`,
      plannedMinutes: 60,
      actualMinutes: 0,
      todoId: null,
      treeNodeId: null,
    }));

    render(<WeekSchedule />);

    expect(screen.getAllByTestId('overlap-group')).toHaveLength(4);
    expect(screen.getByText('독립 4')).toBeVisible();
    expect(screen.queryByText('+1')).not.toBeInTheDocument();
  });

  it('T-SCH-2 다음 주에서 블록을 추가하면 그 주 월요일을 기본값으로 쓴다', async () => {
    const user = userEvent.setup();
    const nextMonday = new Date();
    const day = nextMonday.getDay() || 7;
    nextMonday.setDate(nextMonday.getDate() - day + 8);
    const expected = `${nextMonday.getFullYear()}-${String(nextMonday.getMonth() + 1).padStart(2, '0')}-${String(nextMonday.getDate()).padStart(2, '0')}`;
    render(<WeekSchedule />);

    await user.click(screen.getByRole('button', { name: '다음 주' }));
    await user.click(screen.getByRole('button', { name: '블록 추가' }));

    expect(screen.getByLabelText('날짜')).toHaveValue(expected);
  });
});
