import { daysUntil, ddayLabel } from './year-events';

type Block = {
  id: number;
  date: string;
  title: string;
  todoId: number | null;
  plannedMinutes: number;
  actualMinutes: number;
};
type Todo = { id: number; title: string; status: string };
type Task = {
  id: string | number;
  title: string;
  status?: string | null;
  link: { params?: Record<string, unknown> | null };
};

export type WeekDeadline = { key: string; title: string; dday: string };

/**
 * 연간 탭 "이번 주 마감"(시안 today.html #goals, 가까운 순 3줄). 이번 주 탭이 쓰는 자료만 다시 쓴다.
 * 안 끝난 것만 담는다. 마감일 = 시간표에 넣은 날, 오늘 할 일 줄은 오늘, 날짜가 없는 이번 주 할 일은 일요일.
 */
export const weekDeadlines = ({
  blocks,
  todos,
  tasks,
  today,
  weekEnd,
  limit = 3,
}: {
  blocks: readonly Block[];
  todos: readonly Todo[];
  tasks: readonly Task[];
  today: string;
  weekEnd: string;
  limit?: number;
}): WeekDeadline[] => {
  const open = new Set(
    todos.filter((todo) => todo.status === 'TODO').map((todo) => todo.id)
  );
  const known = new Set(todos.map((todo) => todo.id));
  const seen = new Set<number>();
  const rows: Array<{ key: string; title: string; date: string }> = [];
  for (const block of [...blocks].sort((a, b) =>
    a.date.localeCompare(b.date)
  )) {
    const finished =
      block.plannedMinutes > 0 && block.actualMinutes >= block.plannedMinutes;
    const closed =
      block.todoId !== null &&
      known.has(block.todoId) &&
      !open.has(block.todoId);
    if (block.todoId !== null && seen.has(block.todoId)) continue;
    if (finished || closed || block.date < today) continue;
    if (block.todoId !== null) seen.add(block.todoId);
    rows.push({
      key: `block-${block.id}`,
      title: block.title,
      date: block.date,
    });
  }
  for (const task of tasks) {
    const raw = task.link.params?.todoId;
    const todoId = typeof raw === 'number' ? raw : null;
    if (todoId !== null) {
      if (seen.has(todoId) || (known.has(todoId) && !open.has(todoId)))
        continue;
      seen.add(todoId);
    }
    if (task.status === 'DONE') continue;
    rows.push({ key: `task-${task.id}`, title: task.title, date: today });
  }
  for (const todo of todos) {
    if (todo.status !== 'TODO' || seen.has(todo.id)) continue;
    rows.push({ key: `todo-${todo.id}`, title: todo.title, date: weekEnd });
  }
  return rows
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit)
    .map(({ key, title, date }) => ({
      key,
      title,
      dday: ddayLabel(daysUntil(date, today)),
    }));
};
