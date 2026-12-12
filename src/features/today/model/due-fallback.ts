/**
 * 서버가 마감(dueAt)을 주지 않는 학생의 마감 시각(시안 today.html setRange):
 * 혼자 하는 학생(FREE)은 이번 주 일요일 23:59, 그 밖에는 오늘 23:59 가 마감이다.
 * 이미 마감이 지난 시각은 만들지 않는다(일요일 23:59 를 넘긴 월요일 0시는 다음 일요일로 간다).
 */
export const fallbackDueAt = (
  track: string | null | undefined,
  now: Date = new Date()
): string => {
  const end = new Date(now);
  end.setHours(23, 59, 0, 0);
  if (track === 'FREE') {
    end.setDate(end.getDate() + ((7 - end.getDay()) % 7));
  }
  if (end.getTime() <= now.getTime()) end.setDate(end.getDate() + 7);
  return end.toISOString();
};
