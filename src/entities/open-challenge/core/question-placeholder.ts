/**
 * 그림만 있는 문제에 앱이 대신 채워 넣는 글(지문이 아니다). 저장소·DTO 가 이 상수를 쓰고,
 * 화면은 isPlaceholderQuestionText 인 글만 그림 뒤에 숨긴다. 실제 지문은 보인다.
 */
export const QUESTION_TEXT_PROMPT = '문제 이미지를 보고 답을 선택해 주세요.';
/** 채점 결과의 같은 자리(고른 뒤라 과거형). */
export const QUESTION_TEXT_ANSWERED = '문제 이미지를 보고 답을 선택했어요.';

export const isPlaceholderQuestionText = (text: string) =>
  [QUESTION_TEXT_PROMPT, QUESTION_TEXT_ANSWERED].includes(text.trim());
