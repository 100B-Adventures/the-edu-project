import { describe, expect, it } from 'vitest';

import { hrefOfTodayLink } from '@/features/today/model/today-link';
import { tasksFromServer } from '@/features/today/model/pick-today-action';

describe('오늘 도착 주소 표(FDD v3.0.9 §18.6)', () => {
  it('T-LNK01 NOTE_VIEW 는 단원노트 화면, SOLUTION_VIEW 는 풀이노트 화면으로 간다', () => {
    expect(
      hrefOfTodayLink({ type: 'NOTE_VIEW', params: { nodeId: 31, pageId: 812 } })
    ).toBe('/dashboard/student/unit-notes/31?pageId=812');
    expect(
      hrefOfTodayLink({ type: 'SOLUTION_VIEW', params: { solutionNoteId: 5 } })
    ).toBe('/dashboard/student/solution-notes/5');
  });

  it('T-LNK02 모르는 type 이나 값이 빠진 link 는 이동 없이 null 이다', () => {
    expect(hrefOfTodayLink({ type: 'UNKNOWN' })).toBeNull();
    expect(hrefOfTodayLink({ type: 'NOTE_VIEW', params: {} })).toBeNull();
  });

  it('T-LNK03 N12 줄 #24: TODO_DONE 은 완료 버튼(todoId), PIN_FIX(NOTE_WRITE)·REVIEW 는 이동 링크가 된다', () => {
    const rows = tasksFromServer([
      { id: 'TODO:9', kind: 'TODO', title: '풀기', status: 'TODO', link: { type: 'TODO_DONE', params: { todoId: 9 } } },
      { id: 'PIN:a', kind: 'PIN_FIX', title: '핀 고치기', status: 'TODO', link: { type: 'NOTE_WRITE', params: { nodeId: 31, pageId: 812 } } },
      { id: 'REVIEW:today', kind: 'REVIEW', title: '복습', status: 'TODO', link: { type: 'REVIEW' } },
    ]);
    expect(rows[0]?.cta.todoId).toBe(9);
    expect(rows[1]?.cta.href).toBe(
      '/dashboard/student/unit-notes/31/write?pageId=812'
    );
    expect(rows[2]?.cta.href).toBe('/dashboard/student/review');
  });
});
