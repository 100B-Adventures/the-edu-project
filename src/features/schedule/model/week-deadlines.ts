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
 * 끝남의 기준은 이번 주 탭(week-list.tsx)과 같다: 시간을 다 채운 시간표 줄에 이어진 할 일은 TODO 여도 끝난 것이고,
 * 할 일 상태를 알면 오늘 할 일 줄의 상태보다 앞선다.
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
  const filled = (block: Block) =>
    block.plannedMinutes > 0 && block.actualMinutes >= block.plannedMinutes;
  // 시간을 다 채운 줄에 이어진 할 일. 같은 할 일의 안 끝난 다른 줄은 아래에서 그대로 담는다.
  const filledTodoIds = new Set(
    blocks.filter(filled).map((block) => block.todoId)
  );
  const rows: Array<{ key: string; title: string; date: string }> = [];
  for (const block of [...blocks].sort((a, b) =>
    a.date.localeCompare(b.date)
  )) {
    const closed =
      block.todoId !== null &&
      known.has(block.todoId) &&
      !open.has(block.todoId);
    if (block.todoId !== null && seen.has(block.todoId)) continue;
    if (filled(block) || closed || block.date < today) continue;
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
    if (todoId !== null && (seen.has(todoId) || filledTodoIds.has(todoId)))
      continue;
    const done =
      todoId !== null && known.has(todoId)
        ? !open.has(todoId)
        : task.status === 'DONE';
    if (done) continue;
    if (todoId !== null) seen.add(todoId);
    rows.push({ key: `task-${task.id}`, title: task.title, date: today });
  }
  for (const todo of todos) {
    if (!open.has(todo.id) || seen.has(todo.id) || filledTodoIds.has(todo.id))
      continue;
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
