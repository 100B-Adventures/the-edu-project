import { describe, expect, it } from 'vitest';

import { dto } from './open-challenge.dto';

const base = {
  challengeId: 4767,
  subject: 'MATH',
  difficulty: 'LOW',
  wrongAnswerRate: 50,
  sourceText: 'MVP-E dev QA fixture',
  questionText: 'QA 전용: 1을 선택하세요.',
  questionImageUrl: null,
  choices: ['1', '2'],
  participantCount: 4,
  passRate: null,
  points: null,
  examRoundCode: null,
  wrongAnswerRateSource: 'ESTIMATED',
  type: 'MULTIPLE_CHOICE',
  units: [],
  aiSupported: true,
};

describe('오픈챌린지 문제 상세 응답 계약', () => {
  it('대조표 #17 번호 없는 문제(questionNumber=null)는 번호를 지어내지 않고 null 로 파싱한다(풀이 화면이 찾을 수 없음으로 떨어지던 원인)', () => {
    const parsed = dto.detail.parse({ ...base, questionNumber: null });
    expect(parsed.questionNumber).toBeNull();
  });

  it('번호 필드가 아예 없어도 null 이다(1번으로 만들지 않는다)', () => {
    const rest: Partial<typeof base & { questionNumber: number }> = { ...base };
    expect(dto.detail.parse(rest).questionNumber).toBeNull();
  });

  it('번호가 있으면 그대로 둔다', () => {
    expect(
      dto.detail.parse({ ...base, questionNumber: 9 }).questionNumber
    ).toBe(9);
  });

  it('번호 필드가 문자열이면 거절한다', () => {
    expect(() => dto.detail.parse({ ...base, questionNumber: 'x' })).toThrow();
  });
});
