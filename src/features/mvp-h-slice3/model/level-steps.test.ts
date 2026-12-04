import { describe, expect, test } from 'vitest';

import { LEVEL_STEPS, deriveLevelStep } from './level-steps';
import type { LevelStepState } from './level-steps';

const base: LevelStepState = {
  loading: false,
  expired: false,
  phase: 'readiness',
  answeredAll: false,
  submitting: false,
  resultStatus: null,
  shared: false,
};

describe('T-FRM-06 레벨 테스트 단계 도출 (FDD 3.0.7 §19.6)', () => {
  test('단계 8개의 이름과 순서가 시안 level.html 의 S 와 같다', () => {
    expect(LEVEL_STEPS.map((step) => step.label)).toEqual([
      '오독공이 받는 학생',
      '학년·성적·목표·고민',
      '맞춤 문제 3개',
      '실전편 · 선택',
      'AI 평가',
      'AI 평가 결과',
      '결과 공유',
      '신청·결제',
    ]);
  });

  const cases: Array<[string, Partial<LevelStepState>, string]> = [
    ['시작 전 확인(readiness)', {}, 'intro'],
    ['이어 풀 세션 확인 중', { loading: true, phase: 'answers' }, 'intro'],
    ['이전 테스트 만료', { expired: true, phase: 'answers' }, 'intro'],
    ['프로필 입력', { phase: 'profile' }, 'form'],
    ['문제 푸는 중(답 미완)', { phase: 'answers' }, 'probs'],
    // 승인 시안 level.html:350-352는 문제 풀이와 필기 업로드를 `probs` 한 단계에 둔다.
    [
      '세 문제 답 완료 = 문제·필기 단계 유지',
      { phase: 'answers', answeredAll: true },
      'probs',
    ],
    // 승인 시안 level.html:362-366에서 실전편 선택 화면에 들어갈 때만 `photo` 단계다.
    [
      '실전편 선택 진입',
      { phase: 'declaration', answeredAll: true },
      'photo',
    ],
    [
      '제출 중',
      { phase: 'answers', answeredAll: true, submitting: true },
      'wait',
    ],
    ['채점 대기 QUEUED', { phase: 'answers', resultStatus: 'QUEUED' }, 'wait'],
    ['결과 DONE', { phase: 'answers', resultStatus: 'DONE' }, 'result'],
    [
      '결과 WAITING_TEACHER',
      { phase: 'answers', resultStatus: 'WAITING_TEACHER' },
      'result',
    ],
    [
      '결과 공유함',
      { phase: 'answers', resultStatus: 'DONE', shared: true },
      'share',
    ],
    [
      '결과 FAILED 도 결과 단계',
      { phase: 'answers', resultStatus: 'FAILED' },
      'result',
    ],
  ];

  test.each(cases)('%s → %s', (_name, patch, expected) => {
    expect(deriveLevelStep({ ...base, ...patch })).toBe(expected);
  });

  test('신청·결제(ok)는 신청을 누르기 전에는 나오지 않는다', () => {
    for (const [, patch] of cases) {
      expect(deriveLevelStep({ ...base, ...patch })).not.toBe('ok');
    }
  });

  test('결과를 본 뒤 신청을 누르면 신청·결제(ok) 단계다', () => {
    expect(
      deriveLevelStep({
        ...base,
        phase: 'answers',
        resultStatus: 'DONE',
        applying: true,
      })
    ).toBe('ok');
  });
});
