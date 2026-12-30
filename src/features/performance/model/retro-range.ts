/** '전체' 탭 회고의 주 계산. 서버는 주 단위 조회(GET /student/retrospects?weekOf=)만 준다. */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** 그 날짜가 든 주의 월요일(yyyy-MM-dd). */
export const mondayOf = (iso: string) => {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};

/** 시작일이 든 주부터 이번 주 직전 주까지의 월요일. 최신 주가 앞이다. */
export const pastWeekStarts = (startDate: string, currentMonday: string) => {
  const first = Date.parse(`${mondayOf(startDate)}T00:00:00Z`);
  const weeks: string[] = [];
  for (
    let time = Date.parse(`${currentMonday}T00:00:00Z`) - WEEK_MS;
    time >= first;
    time -= WEEK_MS
  )
    weeks.push(new Date(time).toISOString().slice(0, 10));
  return weeks;
};
