import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TodayTaskList } from '@/features/today/components/today-task-list';

const task = {
  key: 'PRACTICE_SET:22',
  kind: 'PRACTICE_SET' as const,
  title: '유형 연습 3문제',
  meta: '1/3 푼 문제',
  grid: [
    { no: 1, challengeId: 7, done: true },
    { no: 2, challengeId: 8, done: false },
    { no: 3, challengeId: 9, done: false },
  ],
  cta: { label: '남은 2문제 풀러 가기', href: '/open-challenge/8' },
};

describe('오늘 할 일 목록 머리·격자(TD4·TD7)', () => {
  it('T-GRD01 머리에 58일 N일차와 개수가 나오고 펼친 줄에 푼 것·다음 문제 격자가 그려진다', () => {
    render(
      <TodayTaskList
        tasks={[task]}
        total={5}
        done={1}
        dayNo={22}
        pendingId={null}
        onComplete={vi.fn()}
      />
    );
    expect(screen.getByText(/58일 22일차 · 5개 중 1개 완료/)).toBeTruthy();
    const grid = screen.getByTestId('practice-grid');
    const cells = within(grid).getAllByRole('link');
    expect(cells.map((c) => c.getAttribute('data-state'))).toEqual([
      'done',
      'next',
      'todo',
    ]);
    expect(cells[1]?.getAttribute('href')).toBe('/open-challenge/8');
    expect(
      screen.getByRole('link', { name: '남은 2문제 풀러 가기' })
    ).toBeTruthy();
  });

  it('T-GRD02 일차가 없는 학생(1:1·무료)은 머리에 개수만 나온다', () => {
    render(
      <TodayTaskList
        tasks={[task]}
        total={4}
        done={0}
        pendingId={null}
        onComplete={vi.fn()}
      />
    );
    expect(screen.queryByText(/58일/)).toBeNull();
    expect(screen.getByText(/4개 중 0개 완료/)).toBeTruthy();
  });
});
