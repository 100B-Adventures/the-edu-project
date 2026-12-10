/**
 * FDD TD10: 연간 일정 위 58일 띠. 프로그램을 받는 학생에게만 보인다.
 * 시작일 = 오늘 - (몇째 날 - 1), 끝 = 시작 + 총 일수 - 1.
 */
type BandInput = {
  currentDay: number;
  totalDays: number;
  elapsedDays?: number | null;
} | null;

const addDays = (date: string, days: number): string => {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

export const programBand = (
  program: BandInput,
  today: string
): { startsOn: string; endsOn: string; label: string } | null => {
  if (!program || program.totalDays <= 0) return null;
  const elapsed = Math.max(1, program.elapsedDays ?? program.currentDay);
  const startsOn = addDays(today, -(elapsed - 1));
  return {
    startsOn,
    endsOn: addDays(startsOn, program.totalDays - 1),
    label: `${program.totalDays}일 프로그램 · ${elapsed}일차`,
  };
};
