import type { ScheduleBlock } from '@/features/schedule/api/schedule-api';
import { blockDestination } from '@/features/schedule/model/block-destination';
import { KIND_LABEL, minuteLabel } from '@/features/schedule/model/time-axis';

import type { TodayTask } from './pick-today-action';

const CTA_BY_KIND: Record<string, string> = {
  CONCEPT_NOTE: '개념노트 쓰기',
  SOLUTION_NOTE: '풀이 열기',
  BLANK: '백지에 풀기',
  N_READ: 'N회독 열기',
};

/**
 * 오늘 요일 칸에 넣은 시간표 줄을 오늘 탭 할 일 줄로 바꾼다(M41, 시안 today.html: 이번 주에 넣은 것이 오늘 탭에도 보임).
 * 이미 오늘 할 일 줄로 올라온 할 일(todoId)과 이미 끝낸 할 일에 이어 붙은 줄은 중복이라 뺀다.
 */
export const blocksAsTodayTasks = (
  blocks: ScheduleBlock[],
  shownTodoIds: ReadonlySet<number>,
  doneTodoIds: ReadonlySet<number>
): TodayTask[] =>
  [...blocks]
    .filter(
      (block) =>
        block.todoId === null ||
        (!shownTodoIds.has(block.todoId) && !doneTodoIds.has(block.todoId))
    )
    .sort((a, b) => a.startMin - b.startMin)
    .map((block) => {
      const label = block.kind ? KIND_LABEL[block.kind] : '내가 넣음';
      const href = blockDestination(block);
      return {
        key: `block-${block.id}`,
        kind: 'BLOCK' as const,
        title: block.title,
        meta: `${label} · ${minuteLabel(block.startMin)} · 이번 주 시간표`,
        done:
          block.plannedMinutes > 0 &&
          block.actualMinutes >= block.plannedMinutes,
        cta: {
          label: (block.kind && CTA_BY_KIND[block.kind]) || '열기',
          href: href ?? undefined,
        },
      };
    });
