'use client';

import { useParams } from 'next/navigation';

import {
  useOfficeSummaryQuery,
  useRoomLecturesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { LectureList } from '@/features/study-rooms/components/office/lecture-list';
import { MiniSpinner } from '@/shared/components/loading';
import { useRole } from '@/shared/hooks/use-role';

/**
 * 교무실 강의 탭(시안 t-room.html). 시안에 없는 옛 "수업 노트" 목록(정렬·20개씩·검색·쪽 이동)은 두지 않는다(DD-04).
 */
export default function StudyNotePage() {
  const { role } = useRole();
  const { id } = useParams();
  const studyRoomId = Number(id);

  // 머리 카드가 강의가 있다고 한 방에서만 목록을 부른다(강의가 없는 방은 시안의 빈 상태를 쓴다).
  const summaryQuery = useOfficeSummaryQuery(studyRoomId);
  const summary = summaryQuery.data;
  const hasRecordedLectures = (summary?.recordedLectureCount ?? 0) > 0;
  const lecturesQuery = useRoomLecturesQuery(studyRoomId, hasRecordedLectures);
  const lectures = lecturesQuery.data ?? [];
  const lectureStatus = !summary
    ? 'loading'
    : !hasRecordedLectures
      ? 'empty'
      : lecturesQuery.isError
        ? 'error'
        : lecturesQuery.isPending
          ? 'loading'
          : lectures.length === 0
            ? 'empty'
            : 'ready';

  if (!role) {
    return <MiniSpinner />;
  }

  return (
    <LectureList
      lectures={lectures}
      status={lectureStatus}
      showProgress={role === 'ROLE_STUDENT'}
      onRetry={() => lecturesQuery.refetch()}
    />
  );
}
