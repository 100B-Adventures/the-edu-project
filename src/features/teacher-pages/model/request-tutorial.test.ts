import { describe, expect, it } from 'vitest';

import { tutorialLabel, weekMinutesLabel } from './request-tutorial';

const progress = {
  doneSteps: 0,
  totalSteps: 7,
  conceptNotes: 0,
  solutionNotes: 0,
  firstRounds: 0,
};

describe('신청 줄 튜토리얼 진행 한 줄 (시안 t-requests.html:103)', () => {
  it('T-G5-TUT-FE-1 끝낸 학생은 노트·회독 개수를 함께 보인다', () => {
    expect(
      tutorialLabel({
        ...progress,
        phase: 'DONE',
        doneSteps: 7,
        conceptNotes: 1,
        solutionNotes: 1,
        firstRounds: 1,
      })
    ).toBe('튜토리얼 끝 · 개념노트 1 · 풀이노트 1 · 1회독 1');
  });

  it('T-G5-TUT-FE-2 하던 중이면 k/7, 안 했거나 값이 없으면 시작 전', () => {
    expect(
      tutorialLabel({ ...progress, phase: 'IN_PROGRESS', doneSteps: 3 })
    ).toBe('튜토리얼 3/7');
    expect(tutorialLabel({ ...progress, phase: 'NOT_STARTED' })).toBe(
      '튜토리얼 시작 전'
    );
    expect(tutorialLabel(null)).toBe('튜토리얼 시작 전');
    expect(tutorialLabel(undefined)).toBe('튜토리얼 시작 전');
  });

  it('T-G5-WEEK-FE-1 쓴 시간은 분, 한 시간이 넘으면 시간·분으로, 값이 없으면 대시', () => {
    expect(weekMinutesLabel(40)).toBe('약 40분');
    expect(weekMinutesLabel(60)).toBe('약 1시간');
    expect(weekMinutesLabel(80)).toBe('약 1시간 20분');
    expect(weekMinutesLabel(0)).toBe('약 0분');
    expect(weekMinutesLabel(null)).toBe('–');
  });
});
