import { describe, expect, it } from 'vitest';

import {
  schoolText,
  stuckDetailText,
  unansweredQuestionChip,
} from './tstudent-sections';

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

describe('막힌 곳 이유 이름(학생 화면과 같은 한글)', () => {
  it('TSTU-REASON-1 서버 코드값은 한글 이름으로 바꿔 보인다', () => {
    expect(stuckDetailText('NOT_FINISHED')).toBe('마무리 못 함');
    expect(stuckDetailText('CONCEPT_GAP')).toBe('개념 부족');
    expect(stuckDetailText('TOOK_LONG, NO_APPROACH')).toBe(
      '오래 걸림, 접근 못 함'
    );
  });
  it('TSTU-REASON-2 사람이 쓴 글과 모르는 코드는 그대로 두고, 값이 없으면 빈 글이다', () => {
    expect(stuckDetailText('외분점 7번에서 12분 멈춤')).toBe(
      '외분점 7번에서 12분 멈춤'
    );
    expect(stuckDetailText('UNKNOWN_CODE')).toBe('UNKNOWN_CODE');
    expect(stuckDetailText(null)).toBe('');
  });
});

describe('학교 줄', () => {
  it('서버의 학교급 코드를 그대로 보이지 않는다', () => {
    expect(schoolText('HIGH 2')).toBe('고등학교 2학년');
    expect(schoolText('MIDDLE')).toBe('중학교');
    expect(schoolText('OTHER')).toBeNull();
    expect(schoolText(null)).toBeNull();
    expect(schoolText('한빛고 2학년')).toBe('한빛고 2학년');
  });
});
