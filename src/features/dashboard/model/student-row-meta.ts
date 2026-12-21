/**
 * 선생님 학생 현황 줄(시안 t.thome)의 글: "숙명여고 고2 · 접속 10분 전".
 * 서버가 값을 안 준 칸은 글에서 뺀다(지어내지 않는다).
 */
const LEVEL_CHAR: Record<string, string> = {
  ELEMENTARY: '초',
  MIDDLE: '중',
  HIGH: '고',
};

export const formatSchoolGrade = (
  schoolName: string | null,
  schoolLevel: string | null,
  currentGrade: number | null
) => {
  const grade =
    currentGrade != null
      ? `${LEVEL_CHAR[schoolLevel ?? ''] ?? ''}${currentGrade}`
      : '';
  return [schoolName, grade].filter(Boolean).join(' ');
};

/** 시안 표기: 방금 · 10분 전 · 1시간 전 · 어제 · 2일 전. 서버 시각(시간대 없는 ISO)을 그대로 지금과 견준다. */
export const formatLastAccess = (iso: string | null, now = new Date()) => {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return null;
  const minutes = Math.max(0, Math.floor((now.getTime() - time) / 60000));
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '어제' : `${days}일 전`;
};

export const studentRowMeta = (
  room: {
    schoolName: string | null;
    schoolLevel: string | null;
    currentGrade: number | null;
    lastActiveAt: string | null;
  },
  now = new Date()
) => {
  const school = formatSchoolGrade(
    room.schoolName,
    room.schoolLevel,
    room.currentGrade
  );
  const access = formatLastAccess(room.lastActiveAt, now);
  return [school, access ? `접속 ${access}` : ''].filter(Boolean).join(' · ');
};
