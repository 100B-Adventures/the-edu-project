import { describe, expect, it } from 'vitest';

import { hrefOfTodayLink } from './today-link';

describe('TODAY-LINK 오늘 줄 도착 주소', () => {
  it('TODAY-LINK-1 풀이노트 1장(BLANK_RETRY)은 오답 기록이 있으면 백지 다시 풀기로 간다 (D-158, PRD AC-60i)', () => {
    expect(
      hrefOfTodayLink({
        type: 'NOTE_WRITE',
        params: { solutionNoteId: 55, challengeId: 8, wrongAnswerId: 91 },
      })
    ).toBe('/dashboard/student/review/blank/91');
  });

  it('TODAY-LINK-2 풀이노트 핀 고치기 줄(오답 기록 없음, 백지 다시 풀기 아님)은 그 풀이노트로 간다', () => {
    expect(
      hrefOfTodayLink({
        type: 'NOTE_WRITE',
        params: { solutionNoteId: 55, challengeId: 8 },
      })
    ).toBe('/dashboard/student/solution-notes/55');
  });

  it('TODAY-LINK-3 58일 개념노트 쓰기 줄(dayNo)은 영향 없음', () => {
    expect(hrefOfTodayLink({ type: 'NOTE_WRITE', params: { dayNo: 3 } })).toBe(
      '/dashboard/student/program/days/3'
    );
  });

  it('TODAY-LINK-4 시작 가능한 오답 기록이 없는 풀이노트 1장(BLANK_RETRY_WAIT)은 풀이노트로 보내지 않고 이동 없이 글로만 둔다 (D-158)', () => {
    expect(
      hrefOfTodayLink({
        type: 'BLANK_RETRY_WAIT',
        params: { solutionNoteId: 55, challengeId: 8 },
      })
    ).toBeNull();
  });
});

describe('PIN-1·PIN-2 풀이 핀 줄과 받은 것 카드는 그 핀 주소로 간다', () => {
  it.each(['NOTE_WRITE', 'SOLUTION_VIEW'])('%s', (type) => {
    expect(
      hrefOfTodayLink({
        type,
        params: {
          solutionNoteId: 55,
          challengeId: 8,
          versionNo: 2,
          pinId: 41,
        },
      })
    ).toBe('/dashboard/student/solution-notes/55?versionNo=2&pinId=41');
  });
});
