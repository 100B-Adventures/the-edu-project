import { describe, expect, it } from 'vitest';

import { blocksAsTodayTasks } from './blocks-as-tasks';

const block = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  date: '2026-12-11',
  startMin: 1260,
  endMin: 1320,
  track: 'SELF' as const,
  title: `줄 ${id}`,
  plannedMinutes: 60,
  actualMinutes: 0,
  todoId: null,
  treeNodeId: null,
  kind: 'BLANK' as const,
  ...over,
});

describe('M41 오늘 요일에 넣은 시간표 줄이 오늘 탭 할 일로 보인다', () => {
  it('T-BLK-1 백지 줄은 "백지에 풀기" 로 N회독 쪽으로 가는 줄이 된다', () => {
    const [task] = blocksAsTodayTasks([block(1)], new Set(), new Set());
    expect(task?.title).toBe('줄 1');
    expect(task?.cta).toEqual({
      label: '백지에 풀기',
      href: '/dashboard/student/review',
    });
    expect(task?.meta).toContain('백지');
    expect(task?.done).toBe(false);
  });
  it('T-BLK-2 이미 오늘 할 일 줄로 올라온 할 일과 이어 붙은 줄, 끝낸 할 일 줄은 중복이라 뺀다', () => {
    const tasks = blocksAsTodayTasks(
      [block(1, { todoId: 5 }), block(2, { todoId: 6 }), block(3)],
      new Set([5]),
      new Set([6])
    );
    expect(tasks.map((task) => task.key)).toEqual(['block-3']);
  });
  it('T-BLK-3 한 시간이 계획을 채우면 완료로 센다', () => {
    const [task] = blocksAsTodayTasks(
      [block(1, { actualMinutes: 60 })],
      new Set(),
      new Set()
    );
    expect(task?.done).toBe(true);
  });
});
