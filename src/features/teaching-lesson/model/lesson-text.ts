const WEEKDAY_KO: Record<string, string> = {
  MON: '월',
  TUE: '화',
  WED: '수',
  THU: '목',
  FRI: '금',
  SAT: '토',
  SUN: '일',
};

const MODE_KO: Record<string, string> = {
  ONLINE: '온라인',
  OFFLINE: '오프라인',
};

/**
 * 서버가 조립해 준 수업 일정 글("MON 19:00", "ONLINE")에 남은 코드 낱말만 한글로 바꾼다.
 * 영문 대문자 낱말 단위로만 바꾸고 나머지 글(사람이 쓴 문장 포함)은 그대로 둔다.
 */
export const localizeLessonText = (text: string | null | undefined) =>
  (text ?? '').replace(
    /\b(MON|TUE|WED|THU|FRI|SAT|SUN|ONLINE|OFFLINE)\b/g,
    (word) => WEEKDAY_KO[word] ?? MODE_KO[word] ?? word
  );
