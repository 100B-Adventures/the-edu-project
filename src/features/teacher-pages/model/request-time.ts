const pad = (value: number) => String(value).padStart(2, '0');
const dayKey = (date: Date) =>
  date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

/**
 * 신청 시각 한 줄(시안 t-requests 줄 오른쪽 '오늘 20:14' · '어제 21:40').
 * 오늘·어제가 아니면 '12/3 20:14'. 읽을 수 없는 값이면 빈 문자열(줄에서 그 칸을 그리지 않는다).
 */
export const requestTimeLabel = (createdAt: string, now = new Date()) => {
  const at = new Date(createdAt);
  if (!createdAt || Number.isNaN(at.getTime())) return '';
  const clock = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(at) === dayKey(now)) return `오늘 ${clock}`;
  if (dayKey(at) === dayKey(yesterday)) return `어제 ${clock}`;
  return `${at.getMonth() + 1}/${at.getDate()} ${clock}`;
};

/** 줄 둘째 줄: 신청서의 '학년 · 요일'. 둘 다 없으면 학생이 적은 희망 시간, 그것도 없으면 '요일 미정'. */
export const requestMetaLabel = (row: {
  grade?: string;
  days?: string;
  preferredTime: string | null;
}) => {
  const parts = [row.grade, row.days].filter(Boolean);
  return parts.length > 0
    ? parts.join(' · ')
    : (row.preferredTime ?? '요일 미정');
};
