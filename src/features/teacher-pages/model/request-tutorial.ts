import type { TutorialProgress } from '@/features/mvp-h-slice3/api/backend-extras';

/**
 * 신청 줄 아래 튜토리얼 진행 한 줄(시안 t-requests.html:103).
 * 끝 = '튜토리얼 끝 · 개념노트 1 · 풀이노트 1 · 1회독 1', 중간 = '튜토리얼 3/7', 안 했거나 서버 값이 없으면 '튜토리얼 시작 전'.
 */
export const tutorialLabel = (tutorial: TutorialProgress | null | undefined) => {
  if (tutorial?.phase === 'DONE') {
    return `튜토리얼 끝 · 개념노트 ${tutorial.conceptNotes} · 풀이노트 ${tutorial.solutionNotes} · 1회독 ${tutorial.firstRounds}`;
  }
  if (tutorial?.phase === 'IN_PROGRESS') {
    return `튜토리얼 ${tutorial.doneSteps}/${tutorial.totalSteps}`;
  }
  return '튜토리얼 시작 전';
};

/** 쓴 시간 한 칸(시안 `쓴 시간 약 40분`). 60분 이상이면 '약 1시간 20분'. 값이 없으면 '–'. */
export const weekMinutesLabel = (minutes: number | null | undefined) => {
  if (minutes === null || minutes === undefined) return '–';
  if (minutes < 60) return `약 ${minutes}분`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `약 ${hours}시간` : `약 ${hours}시간 ${rest}분`;
};
