/**
 * 시안 v3.1.9 today.html `drawYear`(연간 히트맵): 학년도(3월 ~ 다음해 2월) 12줄 x 31칸.
 * 줄마다 그 달의 날수만 칸을 만들고 나머지는 빈 칸이다.
 */
export const ACADEMIC_MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2] as const;

export const DAYS_PER_ROW = 31;

type Ymd = { year: number; month: number; day: number };

const parse = (date: string): Ymd => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
  day: Number(date.slice(8, 10)),
});

const key = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** 오늘이 속한 학년도의 시작 해. 3월부터 새 학년도라 1·2월은 전해다. */
export const academicYearStart = (today: string): number => {
  const { year, month } = parse(today);
  return month >= 3 ? year : year - 1;
};

/** 그 학년도 줄에서 이 달이 놓이는 해(1·2월은 다음 해). */
export const rowYear = (start: number, month: number): number =>
  month >= 3 ? start : start + 1;

export const daysInMonth = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** 일정 조회 범위: 학년도 3/1 ~ 다음 해 2월 말. */
export const academicRange = (start: number): { from: string; to: string } => ({
  from: key(start, 3, 1),
  to: key(start + 1, 2, daysInMonth(start + 1, 2)),
});

export type YearCellState = {
  day: number;
  date: string;
  past: boolean;
  today: boolean;
  inBand: boolean;
};

/** 줄 하나(달)의 칸. 그 달에 없는 날(31일 칸이 비는 달)은 만들지 않는다. */
export const monthCells = (
  start: number,
  month: number,
  today: string,
  band: { startsOn: string; endsOn: string } | null
): YearCellState[] => {
  const year = rowYear(start, month);
  return Array.from({ length: daysInMonth(year, month) }, (_, index) => {
    const day = index + 1;
    const date = key(year, month, day);
    return {
      day,
      date,
      past: date < today,
      today: date === today,
      inBand: band !== null && date >= band.startsOn && date <= band.endsOn,
    };
  });
};

/** 위 날짜 숫자 줄: 1 과 5 의 배수만 적는다(시안 `(i+1)%5===0||i===0`). */
export const dayRulerLabel = (day: number): string =>
  day === 1 || day % 5 === 0 ? String(day) : '';

/** 이번 달 마지막 날 23:59(연간 탭 마감 칩, 시안 today.html setRange year). */
export const endOfMonthIso = (now: Date): string =>
  new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 0).toISOString();
