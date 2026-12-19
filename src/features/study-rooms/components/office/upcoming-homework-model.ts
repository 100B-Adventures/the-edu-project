import type { HomeworkPageable } from '@/entities/homework/types';
import { useGetStudentHomeworkList } from '@/features/homework/hooks/student/useStudentHomeworkQuries';
import { useGetTeacherHomeworkList } from '@/features/homework/hooks/teacher/useTeacherHomeworkQuries';

/** 교무실 "다가오는 과제" 칸이 보이는 줄 수(시안 t-room.html:89, FDD §5.7 AC-67c). */
export const UPCOMING_HOMEWORK_LIMIT = 3;

/** 마감이 가까운 순으로 받아 지난 마감을 클라이언트에서 뺀다. 20 은 목록 API 가 받는 가장 작은 크기. */
const UPCOMING_PAGEABLE: HomeworkPageable = {
  page: 0,
  size: 20,
  sortKey: 'DEADLINE_IMMINENT',
};

export type UpcomingHomeworkItem = {
  id: number;
  title: string;
  deadline: string;
  deadlineLabel: 'UPCOMING' | 'TODAY' | 'OVERDUE';
  dday: number;
};

export type UpcomingHomeworkStatus = 'loading' | 'error' | 'empty' | 'ready';

const toTime = (deadline: string) => {
  const time = Date.parse(deadline);
  return Number.isNaN(time) ? Number.MAX_SAFE_INTEGER : time;
};

/** 지난 마감은 빼고 가까운 날짜순으로 최대 3건. */
export const pickUpcomingHomework = <T extends UpcomingHomeworkItem>(
  items: readonly T[],
  limit: number = UPCOMING_HOMEWORK_LIMIT
): T[] =>
  items
    .filter((item) => item.deadlineLabel !== 'OVERDUE')
    .sort((a, b) => toTime(a.deadline) - toTime(b.deadline))
    .slice(0, limit);

/** "12/03 23:59". 형식을 못 읽으면 빈 글자. */
export const formatDeadline = (deadline: string) => {
  const match = /^\d{4}-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(deadline);
  return match ? `${match[1]}/${match[2]} ${match[3]}:${match[4]}` : '';
};

/** 줄 첫머리 문구: 오늘 마감이면 "오늘 마감", 아니면 "D-3". */
export const deadlineBadge = (item: UpcomingHomeworkItem) =>
  item.deadlineLabel === 'TODAY' ? '오늘 마감' : `D-${Math.max(item.dday, 0)}`;

/** 방 구성원으로 확인된 뒤(enabled)에만 부른다. 역할에 맞는 목록 하나만 요청한다. */
export const useUpcomingHomework = (
  studyRoomId: number,
  role: 'teacher' | 'student',
  enabled: boolean
) => {
  const teacherQuery = useGetTeacherHomeworkList(
    studyRoomId,
    UPCOMING_PAGEABLE,
    enabled && role === 'teacher'
  );
  const studentQuery = useGetStudentHomeworkList(
    studyRoomId,
    UPCOMING_PAGEABLE,
    enabled && role === 'student'
  );
  const query = role === 'teacher' ? teacherQuery : studentQuery;
  const content = query.data?.content ?? [];
  const items = pickUpcomingHomework<UpcomingHomeworkItem>(content);
  // 시안 day-room: 3건 뒤는 "과제 N개 더 보기" 로 같은 자리에 붙는다. 목록 API 한 쪽(20건) 안에서 센다.
  const rest = pickUpcomingHomework<UpcomingHomeworkItem>(
    content,
    Number.MAX_SAFE_INTEGER
  ).slice(UPCOMING_HOMEWORK_LIMIT);
  const status: UpcomingHomeworkStatus = query.isError
    ? 'error'
    : !enabled || query.isPending
      ? 'loading'
      : items.length === 0
        ? 'empty'
        : 'ready';
  return { status, items, rest, refetch: () => query.refetch() };
};
