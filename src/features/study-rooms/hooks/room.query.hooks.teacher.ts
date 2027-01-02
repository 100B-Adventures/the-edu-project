import { StudyNoteQueryKey } from '@/entities/study-note';
import { teacherKeys } from '@/entities/teacher';
import type { TeacherStudyRoomRequests } from '@/features/study-rooms/api/room.api.base';
import { StudyRoomsQueryKey } from '@/features/study-rooms/api/room.query.keys';
import { createTeacherStudyRoomQueryOptions } from '@/features/study-rooms/api/room.query.options.teacher';
import type { StudyRoomSubmitValues } from '@/features/study-rooms/model/room.create.schema';
import { BaseQueryOptions } from '@/shared/lib/query';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notifyMemberFailure } from '../model/member-failure';

export const createTeacherStudyRoomHooks = (
  api: TeacherStudyRoomRequests,
  base?: BaseQueryOptions
) => {
  const qo = createTeacherStudyRoomQueryOptions(api, base);

  // 스터디룸 목록 조회 (강사용)
  const useTeacherStudyRoomsQuery = (options?: { enabled?: boolean }) =>
    useQuery({
      ...qo.teacherList(),
      enabled: options?.enabled ?? true,
    });

  // 스터디룸 상세 조회 (선생님)
  const useTeacherStudyRoomDetailQuery = (
    studyRoomId: number,
    options?: { enabled?: boolean }
  ) =>
    useQuery({
      ...qo.teacherDetail(studyRoomId),
      enabled: options?.enabled ?? true,
    });

  // 스터디룸 생성
  const useCreateStudyRoom = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (payload: StudyRoomSubmitValues) => api.create(payload),
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: StudyRoomsQueryKey.teacherList });

        void qc.invalidateQueries({
          queryKey: teacherKeys.dashboard.studyRoomList(),
        });

        // 마이페이지 캐시 무효화
        void qc.invalidateQueries({ queryKey: teacherKeys.all });
      },
    });
  };

  // 특정 학생 내보내기 (삭제)
  const useRemoveMember = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: api.removeMember,
      // 거절되는 까닭은 대개 화면의 목록이 낡아서다. 알림을 여기서 띄워야 응답 전에 그 학생 줄이 사라져도 나온다.
      onError: (error, variables) => {
        notifyMemberFailure(error, 'remove');
        qc.invalidateQueries({
          queryKey: StudyNoteQueryKey.membersPrefix(
            'teacher',
            variables.studyRoomId
          ),
        });
      },
      onSuccess: (_, variables) => {
        qc.invalidateQueries({
          queryKey: StudyNoteQueryKey.membersPrefix(
            'teacher',
            variables.studyRoomId
          ),
        });
      },
    });
  };

  // 특정 학생 수업 종료하기
  const useTerminateMember = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: api.terminateMember,
      // 거절되는 까닭은 대개 화면의 목록이 낡아서다. 알림을 여기서 띄워야 응답 전에 그 학생 줄이 사라져도 나온다.
      onError: (error, variables) => {
        notifyMemberFailure(error, 'terminate');
        qc.invalidateQueries({
          queryKey: StudyNoteQueryKey.membersPrefix(
            'teacher',
            variables.studyRoomId
          ),
        });
      },
      onSuccess: (_, variables) => {
        qc.invalidateQueries({
          queryKey: StudyNoteQueryKey.membersPrefix(
            'teacher',
            variables.studyRoomId
          ),
        });
      },
    });
  };

  // 특정 학생 수업 다시 시작하기
  const useResumeMember = () => {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: api.resumeMember,
      // 거절되는 까닭은 대개 화면의 목록이 낡아서다. 알림을 여기서 띄워야 응답 전에 그 학생 줄이 사라져도 나온다.
      onError: (error, variables) => {
        notifyMemberFailure(error, 'resume');
        qc.invalidateQueries({
          queryKey: StudyNoteQueryKey.membersPrefix(
            'teacher',
            variables.studyRoomId
          ),
        });
      },
      onSuccess: (_, variables) => {
        qc.invalidateQueries({
          queryKey: StudyNoteQueryKey.membersPrefix(
            'teacher',
            variables.studyRoomId
          ),
        });
      },
    });
  };

  return {
    useTeacherStudyRoomsQuery,
    useTeacherStudyRoomDetailQuery,
    useCreateStudyRoom,
    useRemoveMember,
    useTerminateMember,
    useResumeMember,
  };
};
