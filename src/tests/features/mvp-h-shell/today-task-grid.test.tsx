import { TodayTaskList } from '@/features/today/components/today-task-list';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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

  it('T-GRD03 "오늘 할 일" 제목은 줄바꿈 없이 한 줄이고 부제는 세 폭 모두 제목 옆 한 줄이다', () => {
    render(
      <TodayTaskList
        tasks={[task]}
        total={6}
        done={0}
        dayNo={3}
        pendingId={null}
        onComplete={vi.fn()}
      />
    );
    expect(
      screen.getByRole('heading', { name: '오늘 할 일', level: 2 })
    ).toHaveClass('whitespace-nowrap');
    // 시안 v3.1.13 clean-frames day.today~default@390x844: 390 에서도 부제가 제목 오른쪽에 있다(전폭 줄 아님).
    expect(screen.getByText(/58일 3일차 · 6개 중 0개 완료/)).not.toHaveClass(
      'max-shell:w-full'
    );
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

describe('줄 상태·핀 수(시안 대기/완료, 핀 N)', () => {
  it('T-GRD03 줄 오른쪽에 대기/완료 표시가 있고, 메타에 없던 핀 수는 붙는다', async () => {
    const { tasksFromServer } = await import(
      '@/features/today/model/pick-today-action'
    );
    const rows = tasksFromServer([
      {
        id: 'PIN:x',
        kind: 'PIN_FIX',
        title: '선생님 핀 2개 고치기',
        meta: '미분 · 김쌤',
        pinCount: 2,
        status: 'TODO',
        link: { type: 'NOTE_WRITE', params: { nodeId: 8, pageId: 4646 } },
      },
    ]);
    expect(rows[0]?.meta).toBe('미분 · 김쌤 · 핀 2');
    render(
      <TodayTaskList
        tasks={[
          { ...task, done: true },
          { ...rows[0]!, key: 'b' },
        ]}
        total={2}
        done={1}
        pendingId={null}
        onComplete={vi.fn()}
      />
    );
    expect(
      screen.getAllByTestId('task-status').map((e) => e.textContent)
    ).toEqual(['완료', '대기']);
  });
});
