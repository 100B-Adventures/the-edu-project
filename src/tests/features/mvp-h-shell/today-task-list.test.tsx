import { TodayTaskList } from '@/features/today/components/today-task-list';
import {
  type TodayTodo,
  buildTodayTasks,
} from '@/features/today/model/pick-today-action';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const todo = (
  id: number,
  assignerRole: TodayTodo['assignerRole'],
  weekOf = '2026-11-30',
  status: TodayTodo['status'] = 'TODO'
): TodayTodo => ({ id, title: `할 일 ${id}`, status, assignerRole, weekOf });

describe('T-TDY-LIST 오늘 할 일 줄 목록 (대조표 #23·#24)', () => {
  it('T-TDY-LIST-1 선생님 할 일 → N회독 → 오늘의 문제 → 내가 만든 할 일 순서로 최대 5줄을 만든다', () => {
    const tasks = buildTodayTasks({
      todos: [
        todo(1, 'SELF'),
        todo(2, 'TEACHER', '2026-12-07'),
        todo(3, 'TEACHER', '2026-11-30'),
        todo(4, 'TEACHER', '2026-11-30', 'DONE'),
        todo(5, 'SELF'),
        todo(6, 'SELF'),
      ],
      reviewDueCount: 2,
      firstProblem: { challengeId: 9, reason: '어제 막힌 유형' },
    });
    expect(tasks.map((t) => t.key)).toEqual([
      'todo-3',
      'todo-2',
      'review',
      'problem',
      'todo-1',
    ]);
    expect(tasks.find((t) => t.key === 'review')?.cta.href).toBe(
      '/dashboard/student/review'
    );
    expect(tasks.find((t) => t.key === 'problem')?.cta.href).toContain('9');
  });

  it('T-TDY-LIST-2 할 일·N회독·문제가 하나도 없으면 줄이 0개다(빈 상태 카드가 대신 나온다)', () => {
    expect(
      buildTodayTasks({ todos: [], reviewDueCount: 0, firstProblem: null })
    ).toEqual([]);
  });

  it('T-TDY-LIST-3 첫 줄이 펴진 채 시작하고 다른 줄을 누르면 그 줄만 펴진다', async () => {
    const tasks = buildTodayTasks({
      todos: [todo(1, 'TEACHER'), todo(2, 'TEACHER', '2026-12-07')],
      reviewDueCount: 1,
    });
    render(
      <TodayTaskList
        tasks={tasks}
        total={3}
        done={1}
        pendingId={null}
        onComplete={vi.fn()}
      />
    );
    const rows = screen.getAllByTestId('today-task-row');
    expect(rows.map((r) => r.dataset.open)).toEqual(['true', 'false', 'false']);
    expect(screen.getByText('3개 중 1개 완료')).toBeInTheDocument();
    await userEvent.click(rows[2]?.querySelector('button') as HTMLElement);
    expect(
      screen.getAllByTestId('today-task-row').map((r) => r.dataset.open)
    ).toEqual(['false', 'false', 'true']);
    expect(screen.getByRole('link', { name: 'N회독 열기' })).toHaveAttribute(
      'href',
      '/dashboard/student/review'
    );
  });

  it('T-TDY-LIST-4 할 일 줄의 "다 했어요"는 그 할 일 id 로 완료 요청을 낸다', async () => {
    const onComplete = vi.fn();
    render(
      <TodayTaskList
        tasks={buildTodayTasks({
          todos: [todo(42, 'TEACHER')],
          reviewDueCount: 0,
        })}
        total={1}
        done={0}
        pendingId={null}
        onComplete={onComplete}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: '다 했어요' }));
    expect(onComplete).toHaveBeenCalledWith(42);
  });

  it('T-TDY-LIST-SAY 핀 줄의 한마디는 한 사람의 아바타·AI 동그라미와 함께 말풍선으로 보인다(시안 today.html .say)', async () => {
    const base = {
      key: 'PIN:a',
      kind: 'TODO' as const,
      title: '핀 2개 고치기',
      meta: '',
      cta: { label: '노트 다시 쓰기', href: '/x' },
    };
    render(
      <TodayTaskList
        tasks={[
          {
            ...base,
            say: '정의 두 줄 사이에 극한 기호가 빠졌어요.',
            sayFrom: { kind: 'TEACHER', name: '김쌤', avatarUrl: '/t.png' },
          },
          {
            ...base,
            key: 'PIN:b',
            say: '정의역 조건을 첫 줄로 올려요.',
            sayFrom: { kind: 'AI', name: 'AI' },
          },
        ]}
        total={2}
        done={0}
        pendingId={null}
        onComplete={vi.fn()}
      />
    );
    const first = screen.getByTestId('task-say');
    expect(first.querySelector('img')).not.toBeNull();
    await userEvent.click(
      screen
        .getAllByTestId('today-task-row')[1]
        ?.querySelector('button') as HTMLElement
    );
    const second = screen.getByTestId('task-say');
    expect(second.textContent).toContain('AI');
    expect(second.querySelector('img')).toBeNull();
  });
});

describe('할 일 줄 그림과 대체 아이콘', () => {
  const list = () => {
    const tasks = buildTodayTasks({
      todos: [todo(1, 'TEACHER')],
      reviewDueCount: 0,
      firstProblem: null,
    });
    render(
      <TodayTaskList
        tasks={[
          { ...tasks[0]!, photo: { url: '/pin-paper.png', alt: '풀이' } },
        ]}
        total={1}
        done={0}
        pendingId={null}
        onComplete={() => {}}
      />
    );
    const frame = screen.getByTestId('task-thumb-frame');
    const image = screen.getByTestId('task-thumb');
    const load = (width: number) => {
      Object.defineProperty(image, 'naturalWidth', {
        value: width,
        configurable: true,
      });
      fireEvent.load(image);
    };
    return { icon: () => frame.querySelector('svg'), image, load };
  };

  it('그림이 뜬 뒤에는 아이콘을 그리지 않는다(투명한 그림 뒤로 비치지 않게)', () => {
    const { icon, load } = list();
    expect(icon()).not.toBeNull();
    load(400);
    expect(icon()).toBeNull();
  });

  it('1픽셀 그림이나 깨진 그림이면 아이콘이 남는다', () => {
    const { icon, image, load } = list();
    fireEvent.error(image);
    expect(icon()).not.toBeNull();
    load(1);
    expect(icon()).not.toBeNull();
  });
});
