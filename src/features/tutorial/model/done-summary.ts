import type { TutorialStepState } from './steps';

/**
 * 튜토리얼 끝 화면(시안 _tut.js done(), PRD AC-61j)의 '오늘 남긴 것'.
 * 건너뛴 단계는 0 으로 사실대로 센다. 개념노트 = 1단계, 풀이노트·1회독 = 5단계(백지에 다시 풀고 등록).
 */
export type TutorialDoneSummary = {
  notes: number;
  solutionNotes: number;
  reviews: number;
  /** 첫 개념노트를 남겼으면 레벨 2(AC-61i). 아니면 null(칸을 그리지 않는다). */
  level: number | null;
  exp: number;
};

const isDone = (steps: TutorialStepState[], step: number) =>
  steps.some((item) => item.step === step && item.state === 'DONE');

export const tutorialDoneSummary = (
  steps: TutorialStepState[],
  totalExp: number
): TutorialDoneSummary => {
  const noted = isDone(steps, 1);
  const solved = isDone(steps, 5);
  return {
    notes: noted ? 1 : 0,
    solutionNotes: solved ? 1 : 0,
    reviews: solved ? 1 : 0,
    level: noted ? 2 : null,
    exp: totalExp,
  };
};

/** 모든 단계를 건너뛴 경우(시안 te=zero '오늘은 둘러봤어요'). */
export const allSkipped = (steps: TutorialStepState[]) =>
  steps.filter((item) => item.step < 7).length > 0 &&
  steps
    .filter((item) => item.step < 7)
    .every((item) => item.state === 'SKIPPED');
