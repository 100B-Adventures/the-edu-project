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

describe('할 일 줄 사진·핀(N12 detail, 시안 .it 펼침)', () => {
  it('T-LNK04 N12 줄의 사진·핀 좌표·마지막 한마디가 화면 줄에 그대로 실린다', () => {
    const rows = tasksFromServer([
      {
        id: 'PIN:x',
        kind: 'PIN_FIX',
        title: '미분',
        status: 'TODO',
        photo: { url: 'https://cdn.test/a.png', alt: '미분' },
        link: { type: 'NOTE_WRITE', params: { nodeId: 8, pageId: 4646 } },
        detail: {
          pins: [{ n: 1, x: 0.4, y: 0.3 }],
          say: { text: '부호를 다시 확인해 보자' },
        },
      },
    ]);
    expect(rows[0]?.photo?.url).toBe('https://cdn.test/a.png');
    expect(rows[0]?.pins).toEqual([{ n: 1, x: 0.4, y: 0.3 }]);
    expect(rows[0]?.say).toBe('부호를 다시 확인해 보자');
  });
});
