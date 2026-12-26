import type { StudyNoteMember } from '@/features/study-notes/model';

/** 구성원 줄에 먼저 보이는 학생 수(시안 t-room.html:76 `.ms`, 나머지는 "+N 더 보기"). */
export const MEMBER_STRIP_LIMIT = 12;

/** 줄에 올릴 학생: 학부모·종료된 학생은 빼고, 앞에서 LIMIT 명. */
export const pickStripStudents = (
  members: readonly StudyNoteMember[],
  limit: number = MEMBER_STRIP_LIMIT,
  unsubmittedFirst = false
): StudyNoteMember[] => {
  const students = members.filter(
    (m) => m.role === 'ROLE_STUDENT' && !m.isTerminated
  );
  // '오늘 미제출' 칩을 눌러 온 선생님이 그 학생을 보도록. 안에서의 순서는 그대로 둔다.
  if (unsubmittedFirst)
    students.sort(
      (a, b) =>
        Number(a.submittedToday !== false) - Number(b.submittedToday !== false)
    );
  return students.slice(0, limit);
};

/** 머리 카드 구성원 수(전체) 에서 줄에 보인 수를 뺀 나머지. 음수는 0. */
export const hiddenStudentCount = (total: number, shown: number) =>
  Math.max(total - shown, 0);

/** 학생 칸 아래 글(시안 t-room.html:109). 값이 없으면(학생 화면) 줄을 그리지 않는다. */
export const memberStatusLabel = (
  member: Pick<StudyNoteMember, 'submittedToday' | 'programDayNo'>,
  role: 'teacher' | 'student' = 'student'
): string | null => {
  if (member.submittedToday == null) return null;
  // 회장 12-06: 시안의 "아직"은 뜻이 안 통한다. 뜻이 보이는 "오늘 안 냄"으로 쓴다(선생님 칸은 학생 상세로 가는 링크).
  if (!member.submittedToday)
    return role === 'teacher' ? '오늘 안 냄 · 알림' : '오늘 안 냄';
  return member.programDayNo ? `${member.programDayNo}일차 냄` : '오늘 냄';
};

/** 아바타 자리 글자: 이름 첫 글자. */
export const initialOf = (name: string) => Array.from(name.trim())[0] ?? '?';
