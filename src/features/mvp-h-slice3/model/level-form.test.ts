import { describe, expect, test } from 'vitest';

import {
  EMPTY_LEVEL_FORM,
  LEVEL_OUT_GRADE,
  buildStartInput,
  canLeaveLevelForm,
  levelFormFromProfile,
  levelFormMissingGoal,
  levelProblemsEyebrow,
} from './level-form';

const consent = { privacyConsent: true, aiConsent: false };

describe('레벨 정보 입력 → 서버 네 칸(시안 3.1.9 form)', () => {
  test('T-LVF-1 학교 다니는 학생: 학년·목표 등급·성적·고민 칩을 서버 글자 칸에 접어 보낸다', () => {
    const input = buildStartInput(
      {
        ...EMPTY_LEVEL_FORM,
        targetGrade: '2등급',
        grade: '고2',
        examName: '2026 10월 학력평가',
        examGrade: '4등급',
        worries: ['개념은 아는데 문제가 안 풀림', '시간이 모자람'],
        worryText: '해설은 이해되는데 다시 못 풀어요',
        studied: ['학원'],
        textbook: '쎈',
      },
      consent
    );
    expect(input).toMatchObject({
      schoolLevel: '고2',
      goal: '2등급',
      currentGrade: '2026 10월 학력평가 4등급',
      recentGrade: '4',
    });
    expect(input.worry).toBe(
      '개념은 아는데 문제가 안 풀림 / 시간이 모자람 / 해설은 이해되는데 다시 못 풀어요 / 공부해 온 것: 학원 / 교재: 쎈'
    );
  });

  test('T-LVF-2 학교에 다니지 않아요: 목표·범위가 목표 칸에 들어가고 성적이 없으면 아직 없어요', () => {
    const form = {
      ...EMPTY_LEVEL_FORM,
      grade: LEVEL_OUT_GRADE,
      outGoal: '수능',
      outRange: '수학Ⅰ·Ⅱ (고2~3 범위)',
      outScoreKind: '아직 없어요',
      worries: ['실수가 많음'],
    };
    const input = buildStartInput(form, consent);
    expect(input.schoolLevel).toBe(LEVEL_OUT_GRADE);
    expect(input.goal).toBe('수능 · 수학Ⅰ·Ⅱ (고2~3 범위)');
    expect(input.currentGrade).toBe('아직 없어요');
    expect(input.recentGrade).toBeUndefined();
    expect(levelProblemsEyebrow(form)).toBe(
      '2 / 3 · 수학Ⅰ·Ⅱ (고2~3 범위) · 목표 수능 맞춤'
    );
  });

  test('T-LVF-3 거절: 학년·목표·고민 중 하나라도 비면 다음이 닫히고, 학교 밖은 목표를 안 고르면 안내가 뜬다', () => {
    expect(canLeaveLevelForm(EMPTY_LEVEL_FORM)).toBe(false);
    const base = { ...EMPTY_LEVEL_FORM, grade: '고1', targetGrade: '3등급' };
    expect(canLeaveLevelForm(base)).toBe(false);
    expect(canLeaveLevelForm({ ...base, worries: ['실수가 많음'] })).toBe(true);
    const out = {
      ...EMPTY_LEVEL_FORM,
      grade: LEVEL_OUT_GRADE,
      worryText: '막막해요',
    };
    expect(levelFormMissingGoal(out)).toBe(true);
    expect(canLeaveLevelForm(out)).toBe(false);
    expect(canLeaveLevelForm({ ...out, outGoal: '검정고시' })).toBe(true);
  });
});

describe('학교 밖 학생 이어 풀기', () => {
  test('T-LF-TARGET 고민 글에 접은 목표 등급은 칸으로 돌아오고 다시 내도 한 번만 붙는다', () => {
    const form = levelFormFromProfile({
      schoolLevel: 'N수',
      goal: '수능 · 미적분',
      worry: '시간이 부족해요 / 목표 등급: 2등급',
    } as Parameters<typeof levelFormFromProfile>[0]);
    expect(form.targetGrade).toBe('2등급');
    expect(form.worryText).toBe('시간이 부족해요');
  });
});
