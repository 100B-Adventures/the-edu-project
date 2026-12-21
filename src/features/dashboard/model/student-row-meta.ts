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

/**
 * 시안 t.thome 학생 줄 셋째 줄의 상태 글("과제 미제출", "3일 쉼"). 서버가 준 값으로만 만들고, 못 정하면 null.
 * 시안의 "노트 1장 · 방금" 같은 오늘 노트 장수는 서버에 없어 "오늘 제출 완료"로 줄였다.
 */
export const studentRowStatus = (
  room: {
    programDayNo?: number | null;
    submittedToday?: boolean | null;
    lastActiveAt?: string | null;
  },
  now = new Date()
) => {
  // 제출 여부는 58일 방 학생(programDayNo 있음)에게만 붙인다. 다른 방은 기준이 달라 말하지 않는다.
  if (room.programDayNo != null) {
    if (room.submittedToday === true) return '오늘 제출 완료';
    if (room.submittedToday === false) return '과제 미제출';
  }
  if (room.lastActiveAt) {
    const time = new Date(room.lastActiveAt).getTime();
    const days = Math.floor((now.getTime() - time) / 86_400_000);
    if (!Number.isNaN(time) && days >= 3) return `${days}일 쉼`;
  }
  return null;
};

/** 시안 t.thome 이름 옆 배지: 58일 학생은 "22일차", 아니면 1:1 · 무료. */
export const studentRowBadge = (room: {
  programDayNo?: number | null;
  studentName: string | null;
}) =>
  room.programDayNo != null
    ? `${room.programDayNo}일차`
    : room.studentName
      ? '1:1'
      : '무료';
