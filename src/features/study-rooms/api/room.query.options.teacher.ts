import { TeacherStudyRoomRequests } from '@/features/study-rooms/api/room.api.base';
import { StudyRoomsQueryKey } from '@/features/study-rooms/api/room.query.keys';
import { BaseQueryOptions, queryConfig } from '@/shared/lib/query';
import { queryOptions } from '@tanstack/react-query';

import type { StudyRoom, StudyRoomDetail } from '../model/types';

export type TeacherStudyRoomQueryOptions = ReturnType<
  typeof createTeacherStudyRoomQueryOptions
>;

export const createTeacherStudyRoomQueryOptions = (
  api: TeacherStudyRoomRequests,
  qOpt: BaseQueryOptions = {}
) => {
  const opt = { ...queryConfig.DEFAULT_QUERY_OPTION, ...qOpt };

  // 스터디룸 목록 조회
  const teacherList = () =>
    queryOptions<StudyRoom[]>({
      queryKey: StudyRoomsQueryKey.teacherList,
      queryFn: () => api.getStudyRooms(),
      ...opt,
    });

  // 스터디룸 상세 조회
  const teacherDetail = (studyRoomId: number) =>
    queryOptions<StudyRoomDetail>({
      queryKey: StudyRoomsQueryKey.teacherDetail(studyRoomId),
      queryFn: () => api.getStudyRoomDetail(studyRoomId),
      ...opt,
    });

  return { teacherList, teacherDetail };
};
