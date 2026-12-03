import type { StudyNoteMember } from '@/features/study-notes/model';

/** 구성원 줄에 먼저 보이는 학생 수(시안 t-room.html:76 `.ms`, 나머지는 "+N 더 보기"). */
export const MEMBER_STRIP_LIMIT = 12;

/** 줄에 올릴 학생: 학부모·종료된 학생은 빼고, 앞에서 LIMIT 명. */
export const pickStripStudents = (
  members: readonly StudyNoteMember[],
  limit: number = MEMBER_STRIP_LIMIT
): StudyNoteMember[] =>
  members
    .filter((m) => m.role === 'ROLE_STUDENT' && !m.isTerminated)
    .slice(0, limit);

/** 머리 카드 구성원 수(전체) 에서 줄에 보인 수를 뺀 나머지. 음수는 0. */
export const hiddenStudentCount = (total: number, shown: number) =>
  Math.max(total - shown, 0);

/** 학생 칸 아래 글(시안 t-room.html:109). 값이 없으면(학생 화면) 줄을 그리지 않는다. */
export const memberStatusLabel = (
  member: Pick<StudyNoteMember, 'submittedToday' | 'programDayNo'>,
  role: 'teacher' | 'student' = 'student'
): string | null => {
  if (member.submittedToday == null) return null;
  // 시안 t-room.html:112 선생님 칸은 아직 안 낸 학생에 "아직 · 알림"(칸 전체가 학생 상세로 가는 링크, 별도 동작 없음).
  if (!member.submittedToday)
    return role === 'teacher' ? '아직 · 알림' : '아직';
  return member.programDayNo ? `${member.programDayNo}일차 냄` : '오늘 냄';
};

/** 아바타 자리 글자: 이름 첫 글자. */
export const initialOf = (name: string) => Array.from(name.trim())[0] ?? '?';
