import type { LevelStartInput } from './types';

/**
 * 레벨 테스트 두 번째 단계 입력(시안 3.1.9 level.html `form`, PRD AC-68c·AC-83b).
 * 서버는 학년·현재 상태·목표·고민 네 글자 칸과 최근 등급 숫자만 받는다. 시안의 칩 여러 개를
 * 아래 `buildStartInput` 에서 그 네 칸에 접어 넣고, 서버에 없는 칸(공부 범위·교재 등)은 고민 글 뒤에 덧붙인다.
 */
export const LEVEL_TARGET_GRADES = [
  '1등급',
  '2등급',
  '3등급',
  '4등급',
] as const;
export const LEVEL_GRADES = ['고1', '고2', '고3'] as const;
/** 시안 `OUT`: 학교에 다니지 않는 학생의 넷째 선택지 이름. 서버 학년 칸(30자)에 그대로 들어간다. */
export const LEVEL_OUT_GRADE = '학교에 다니지 않아요(검정고시·N수 등)';
export const LEVEL_OUT_GOALS = ['검정고시', '수능', '둘 다'] as const;
export const LEVEL_OUT_RANGES = [
  '공통수학 (고1 범위)',
  '수학Ⅰ·Ⅱ (고2~3 범위)',
  '잘 모름',
] as const;
export const LEVEL_OUT_SCORE_KINDS = [
  '최근 모의고사 등급',
  '검정고시 점수',
  '아직 없어요',
] as const;
export const LEVEL_EXAM_GRADES = [
  '1등급',
  '2등급',
  '3등급',
  '4등급',
  '5등급',
  '6등급 이하',
] as const;
export const LEVEL_WORRIES = [
  '개념은 아는데 문제가 안 풀림',
  '시간이 모자람',
  '실수가 많음',
  '인강만 보고 끝남',
  '어디서부터 할지 모름',
] as const;
export const LEVEL_STUDIED = [
  '학원',
  '인강',
  '문제집 혼자',
  '과외',
  '오독공 전자책',
] as const;

export type LevelFormState = {
  targetGrade: string;
  grade: string;
  outGoal: string;
  outRange: string;
  outScoreKind: string;
  examName: string;
  examGrade: string;
  worries: string[];
  worryText: string;
  studied: string[];
  textbook: string;
};

export const EMPTY_LEVEL_FORM: LevelFormState = {
  targetGrade: '',
  grade: '',
  outGoal: '',
  outRange: '',
  outScoreKind: '',
  examName: '',
  examGrade: '',
  worries: [],
  worryText: '',
  studied: [],
  textbook: '',
};

export const isOutOfSchool = (form: LevelFormState) =>
  form.grade === LEVEL_OUT_GRADE;

/** 시안 `LE=goal0`: 학교 밖 학생이 목표를 안 골랐을 때만 나오는 한 줄. */
export const levelFormMissingGoal = (form: LevelFormState) =>
  isOutOfSchool(form) && !form.outGoal;

/** 다음 · 맞춤 문제 받기가 열리는 조건: 학년과 목표(학교 밖이면 목표 종류)를 골랐고 고민이 한 줄이라도 있다. */
export const canLeaveLevelForm = (form: LevelFormState) => {
  if (!form.grade) return false;
  if (isOutOfSchool(form) ? !form.outGoal : !form.targetGrade) return false;
  return form.worries.length > 0 || form.worryText.trim() !== '';
};

/** 맞춤 문제 머리말(시안 probs `2 / 3 · 고2 · 목표 2등급 맞춤`). */
export const levelProblemsEyebrow = (form: LevelFormState) => {
  if (!form.grade) return '2 / 3';
  if (isOutOfSchool(form)) {
    return `2 / 3 · ${form.outRange || '범위 미정'} · 목표 ${form.outGoal || '입력'} 맞춤`;
  }
  return `2 / 3 · ${form.grade} · 목표 ${form.targetGrade || '입력'} 맞춤`;
};

const digitOf = (examGrade: string) => {
  const digit = examGrade.match(/^[1-6]/)?.[0];
  return digit ?? undefined;
};

const clip = (text: string, max: number) => text.slice(0, max);

const TARGET_PREFIX = '목표 등급: ';

export const buildStartInput = (
  form: LevelFormState,
  consent: { privacyConsent: boolean; aiConsent: boolean }
): LevelStartInput => {
  const out = isOutOfSchool(form);
  const status =
    out && form.outScoreKind === '아직 없어요'
      ? '아직 없어요'
      : [form.examName.trim(), form.examGrade].filter(Boolean).join(' ') ||
        form.outScoreKind ||
        '입력 안 함';
  const background = [
    // 학교 밖 학생의 goal 칸에는 목표 종류가 들어가므로 고른 목표 등급은 고민 글에 덧붙인다.
    out && form.targetGrade ? `${TARGET_PREFIX}${form.targetGrade}` : '',
    form.studied.length > 0 ? `공부해 온 것: ${form.studied.join(', ')}` : '',
    form.textbook.trim() ? `교재: ${form.textbook.trim()}` : '',
  ].filter(Boolean);
  const worry = clip(
    [...form.worries, form.worryText.trim(), ...background]
      .filter(Boolean)
      .join(' / '),
    500
  );
  const recent = digitOf(form.examGrade);
  return {
    ...consent,
    // 이 화면의 AI 동의 문구는 풀이 사진까지 담고 있다. 예전 문구로 시작한 응시에는 이 표시가 없다.
    ...(consent.aiConsent ? { aiPhotoConsent: true as const } : {}),
    schoolLevel: clip(form.grade, 30),
    currentGrade: clip(status, 30),
    goal: clip(
      out
        ? [form.outGoal, form.outRange].filter(Boolean).join(' · ')
        : form.targetGrade,
      200
    ),
    worry,
    ...(recent && (!out || form.outScoreKind !== '검정고시 점수')
      ? { recentGrade: recent }
      : {}),
  };
};

/** 이어 풀기로 돌아온 응시 정보에서 고를 수 있는 칸을 다시 채운다(글자 칸에 접어 넣은 값이라 일부만 복원). */
export const levelFormFromProfile = (
  profile: LevelStartInput
): LevelFormState => {
  // 고민 글에 덧붙였던 목표 등급은 칸으로 되돌린다. 남겨 두면 다시 낼 때 두 번 붙는다.
  const parts = profile.worry?.split(' / ') ?? [];
  const folded = parts.find((part) => part.startsWith(TARGET_PREFIX));
  return {
    ...EMPTY_LEVEL_FORM,
    grade: profile.schoolLevel,
    ...(profile.goal.includes(' · ') ||
    LEVEL_OUT_GOALS.some((g) => g === profile.goal)
      ? {
          outGoal: profile.goal.split(' · ')[0] ?? '',
          outRange: profile.goal.split(' · ')[1] ?? '',
          targetGrade: folded?.slice(TARGET_PREFIX.length) ?? '',
        }
      : { targetGrade: profile.goal }),
    worryText: parts.filter((part) => part !== folded).join(' / '),
  };
};
