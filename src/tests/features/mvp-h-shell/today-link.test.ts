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

  it('T-LNK03 N12 줄 #24: TODO_DONE 은 완료 버튼(todoId), PIN_FIX 는 노트 보기, REVIEW 는 이동 링크가 된다', () => {
    const rows = tasksFromServer([
      { id: 'TODO:9', kind: 'TODO', title: '풀기', status: 'TODO', link: { type: 'TODO_DONE', params: { todoId: 9 } } },
      { id: 'PIN:a', kind: 'PIN_FIX', title: '핀 고치기', status: 'TODO', link: { type: 'NOTE_WRITE', params: { nodeId: 31, pageId: 812 } } },
      { id: 'REVIEW:today', kind: 'REVIEW', title: '복습', status: 'TODO', link: { type: 'REVIEW' } },
    ]);
    expect(rows[0]?.cta.todoId).toBe(9);
    expect(rows[1]?.cta.href).toBe(
      '/dashboard/student/unit-notes/31?pageId=812'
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

describe('58일 오늘 줄(NOTE_WRITE dayNo·PRACTICE_SET grid, FDD TD4·TD7)', () => {
  it('T-LNK05 개념노트 쓰기 줄은 그날 진행일 화면으로, 유형 연습 줄은 격자와 남은 문제 수 버튼을 준다', () => {
    const rows = tasksFromServer([
      {
        id: 'NOTE_WRITE:22',
        kind: 'NOTE_WRITE',
        title: '자료 보며 개념노트 1쪽',
        status: 'TODO',
        link: { type: 'NOTE_WRITE', params: { dayNo: 22 } },
      },
      {
        id: 'PRACTICE_SET:22',
        kind: 'PRACTICE_SET',
        title: '유형 연습 3문제',
        status: 'TODO',
        link: { type: 'CHALLENGE', params: { challengeId: 8 } },
        grid: [
          { no: 1, challengeId: 7, done: true },
          { no: 2, challengeId: 8, done: false },
          { no: 3, challengeId: 9, done: false },
        ],
      },
    ]);
    expect(rows[0]?.cta.href).toBe('/dashboard/student/program/days/22');
    expect(rows[0]?.cta.label).toBe('개념노트 쓰기');
    expect(rows[1]?.cta.label).toBe('남은 2문제 풀러 가기');
    expect(rows[1]?.cta.href).toBe('/open-challenge/8');
    expect(rows[1]?.grid).toHaveLength(3);
  });
});

describe('핀에서 노트 보기로 가는 전이(day.today → note.view)', () => {
  it('T-LNK06 받은 것 핀 글은 노트 보기에 pageId·pinId 를 붙여 간다', () => {
    expect(
      hrefOfTodayLink({
        type: 'NOTE_VIEW',
        params: { nodeId: 7, pageId: 4649, pinId: 31 },
      })
    ).toBe('/dashboard/student/unit-notes/7?pageId=4649&pinId=31');
  });

  it('T-LNK07 선생님 핀 N개 고치기 줄은 쓰기 화면이 아니라 노트 보기에서 그 핀을 연다', () => {
    const rows = tasksFromServer([
      {
        id: 'PIN:UNIT_NOTE_PAGE:4649:v1',
        kind: 'PIN_FIX',
        title: '선생님 핀 2개 고치기',
        status: 'TODO',
        link: {
          type: 'NOTE_WRITE',
          params: { nodeId: 7, pageId: 4649, pinId: 31 },
        },
      },
    ]);
    expect(rows[0]?.cta.href).toBe(
      '/dashboard/student/unit-notes/7?pageId=4649&pinId=31'
    );
  });

  it('T-LNK08 pinId 가 없는 옛 응답도 노트 보기까지는 간다', () => {
    expect(
      hrefOfTodayLink(
        { type: 'NOTE_WRITE', params: { nodeId: 7, pageId: 4649 } },
        { view: true }
      )
    ).toBe('/dashboard/student/unit-notes/7?pageId=4649');
  });
});
