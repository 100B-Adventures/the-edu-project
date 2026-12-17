import { describe, expect, it } from 'vitest';

import { unansweredQuestionChip } from './tstudent-sections';

const stuck = (
  kind: string,
  at: string
): Parameters<typeof unansweredQuestionChip>[0][number] => ({
  kind,
  title: '제목',
  at,
  detail: null,
  thumbnailUrl: null,
});

describe('학생 상세 요약 칩(시안 t-student.html .bd 마지막 칩)', () => {
  const now = new Date('2026-12-17T12:00:00+09:00');
  it('TSTU-CHIP-1 어제 올라온 질문이 답을 기다리면 "어제 질문 답 안 함" 칩이 나온다', () => {
    expect(
      unansweredQuestionChip(
        [stuck('QUESTION', '2026-12-16T22:05:00+09:00')],
        now
      )
    ).toBe('어제 질문 답 안 함');
  });
  it('TSTU-CHIP-2 오래된 질문이면 건수로 적는다', () => {
    expect(
      unansweredQuestionChip(
        [
          stuck('QUESTION', '2026-12-10T22:05:00+09:00'),
          stuck('QUESTION', '2026-12-11T22:05:00+09:00'),
        ],
        now
      )
    ).toBe('질문 2건 답 안 함');
  });
  it('TSTU-CHIP-3 질문이 아닌 막힘(풀다가 막힘·N회독 밀림)만 있으면 칩을 그리지 않는다', () => {
    expect(
      unansweredQuestionChip(
        [
          stuck('SOLVE_STALL', '2026-12-16T22:05:00+09:00'),
          stuck('REVIEW_MISS', '2026-12-16T22:05:00+09:00'),
        ],
        now
      )
    ).toBeNull();
    expect(unansweredQuestionChip([], now)).toBeNull();
  });
});
