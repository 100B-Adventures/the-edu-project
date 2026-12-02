/** 진도 상태 → 진행 막대 칸 수(%). 기록은 상태 셋뿐이라 시청 중은 절반으로 그린다. */
export const progressPercent = (status: string): number => {
  if (status === 'COMPLETED') return 100;
  if (status === 'IN_PROGRESS') return 50;
  return 0;
};

/** 2538 → "42:18". 길이를 모르면 빈 글자. */
export const formatDuration = (sec?: number | null): string => {
  if (sec == null || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};
