/** 고민 타이머 한도(PRD AC-33a 12분, 시안 solve.html 타이머). 시험지형 보기에서 이 시간에서 0 까지 줄어든다. */
export const SOLVE_TIME_LIMIT_SECONDS = 12 * 60;

/** 한도를 넘긴 제출은 막힌 이유 '오래 걸림' 이 미리 골라진다(PRD AC-60f). 제출은 그대로 된다. */
export const isOverTimeLimit = (elapsedSeconds: number) =>
  elapsedSeconds >= SOLVE_TIME_LIMIT_SECONDS;
