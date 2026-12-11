/**
 * 레벨 테스트 단계 8개와 현재 단계 도출(FDD 3.0.7 §19.6).
 * 단계 이름·순서는 시안 v3.0.3 level.html 의 `S` 와 같다.
 */
export const LEVEL_STEPS = [
  { key: 'intro', label: '오독공이 받는 학생' },
  { key: 'form', label: '학년·성적·목표·고민' },
  { key: 'probs', label: '맞춤 문제 3개' },
  { key: 'photo', label: '실전편 · 선택' },
  { key: 'wait', label: 'AI 평가' },
  { key: 'result', label: 'AI 평가 결과' },
  { key: 'share', label: '결과 공유' },
  { key: 'ok', label: '신청·결제' },
] as const;

export type LevelStepKey = (typeof LEVEL_STEPS)[number]['key'];

export type LevelStepState = {
  /** 이어 풀 세션을 확인하는 중 */
  loading: boolean;
  /** 이어갈 수 없는 이전 테스트 */
  expired: boolean;
  phase: 'readiness' | 'profile' | 'answers' | 'photo' | 'declaration';
  /** 문제 세 개 모두 답을 골랐다(필기 업로드는 같은 문제 단계에서 별도로 확인) */
  answeredAll: boolean;
  /** 답안을 서버에 보내는 중 */
  submitting: boolean;
  /** 결과가 있으면 그 상태(QUEUED = 채점 대기), 없으면 null */
  resultStatus: string | null;
  shared: boolean;
  /** 결과를 본 뒤 '58일 프로그램 신청'을 눌러 신청·결제 단계에 있다 */
  applying?: boolean;
};

/**
 * 지금 화면이 8단계 중 어디인가. 'ok'(신청·결제)는 결과를 본 뒤 '58일 프로그램 신청'을
 * 눌렀을 때만 나온다(시안 level.html:376-378).
 */
export const deriveLevelStep = (state: LevelStepState): LevelStepKey => {
  if (state.loading || state.expired) return 'intro';
  if (state.resultStatus !== null) {
    if (state.applying) return 'ok';
    if (state.shared) return 'share';
    return state.resultStatus === 'QUEUED' ? 'wait' : 'result';
  }
  if (state.submitting) return 'wait';
  if (state.phase === 'readiness') return 'intro';
  if (state.phase === 'profile') return 'form';
  return state.phase === 'declaration' || state.phase === 'photo'
    ? 'photo'
    : 'probs';
};

export const levelStepIndex = (key: LevelStepKey) =>
  LEVEL_STEPS.findIndex((step) => step.key === key);
