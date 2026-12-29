/**
 * 지금 단계에서 누를 곳(시안 _tut.js STEP[*].sel 을 앱 화면의 요소로 옮긴 것). 그 요소가 있는 화면에서만 표시가 뜬다.
 * 3단계는 네 차례(T3a~T3d)마다 가리키는 곳이 다르다.
 */
const testId = (id: string) => `[data-testid="${id}"]`;

const STEP3_MARKS = [
  '[aria-label="보기 전환"]',
  testId('edit-bottom-bar'),
  testId('edit-rail-concept-note'),
  testId('challenge-submit-button'),
];

const STEP_MARKS: Record<number, string> = {
  1: `[aria-label="개념노트 쓰기"], ${testId('note-save')}`,
  2: testId('review-quest-item'),
  4: testId('note-save-fix'),
  5: testId('blank-submit'),
  6: '[aria-label="망각곡선"]',
};

export const markSelector = (step: number, tip: number) =>
  step === 3 ? STEP3_MARKS[tip] : STEP_MARKS[step];
