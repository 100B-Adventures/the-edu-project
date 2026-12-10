/**
 * FDD PF1: 내 성과 머리 아래 한 줄, 세 유형 문구(시안 perf.html #psub).
 * 58일은 컴포넌트가 프로그램 값으로 따로 그린다. 여기는 무료·1:1 문구만.
 */
export const perfSubtitle = (
  track: 'FREE' | 'ONE' | 'PAID' | undefined
): string | null => {
  if (track === 'FREE') return '혼자 하는 학생 · 내가 정한 목표';
  if (track === 'ONE') return '1:1 수업';
  return null;
};
