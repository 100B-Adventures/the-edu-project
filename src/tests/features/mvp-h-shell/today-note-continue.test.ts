import type { TodayTaskItem } from '@/entities/shell';
import { tasksFromServer } from '@/features/today/model/pick-today-action';
import { describe, expect, it } from 'vitest';

const item = (kind: string, sayKind: 'AI' | 'TEACHER'): TodayTaskItem =>
  ({
    id: `${kind}:812`,
    kind,
    title: '수열의 극한',
    meta: '이번 주 공부 · 3쪽',
    status: 'TODO',
    photo: null,
    from: null,
    pinCount: null,
    link: { type: 'NOTE_WRITE', params: { nodeId: 31, pageId: 812 } },
    detail: {
      pins: [{ n: 1, x: 0.4, y: 0.28 }],
      say: {
        from: { kind: sayKind, name: '누구', avatarUrl: null },
        text: '정의역 조건을 첫 줄로',
      },
    },
    grid: null,
  }) as unknown as TodayTaskItem;

describe('M25 이어서 쓰기 줄(시안 today.html free 첫 줄)', () => {
  it('T-TDY-M25-1 AI 핀의 말은 "AI 표시: …" 한 줄이고 단추는 이어서 쓰기다', () => {
    const [task] = tasksFromServer([item('NOTE_CONTINUE', 'AI')], {
      track: 'FREE',
    });
    expect(task!.say).toBe('AI 표시: 정의역 조건을 첫 줄로');
    expect(task!.meta).toBe('이번 주 공부 · 3쪽');
    expect(task!.cta.label).toBe('이어서 쓰기');
    expect(task!.pins).toEqual([{ n: 1, x: 0.4, y: 0.28 }]);
  });

  it('T-TDY-M25-2 선생님 말에는 AI 표시를 붙이지 않는다', () => {
    const [task] = tasksFromServer([item('PIN_FIX', 'TEACHER')], {
      track: 'FREE',
    });
    expect(task!.say).toBe('정의역 조건을 첫 줄로');
  });
});
