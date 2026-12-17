import { StudentHomeworkQueryKey, repository } from '@/entities/homework';
import { useMutation, useQueryClient } from '@tanstack/react-query';

type PostStudentHomeworkPayload = {
  studyRoomId: number;
  homeworkId: number;
  content: string;
  mediaIds?: string[];
};
// 학생이 과제 제출
export const usePostStudentHomework = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: PostStudentHomeworkPayload) =>
      repository.student.submit(payload.studyRoomId, payload.homeworkId, {
        content: payload.content,
      }),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.detail(
          variables.studyRoomId,
          variables.homeworkId
        ),
      });
    },
  });
};

/** 학생이 이번 주 과제를 완료로 표시(시안 t-lesson 학생 과제 체크). 목록·상세를 다시 읽어 완료 수가 바로 바뀐다. */
export const useMarkStudentHomeworkDone = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      studyRoomId,
      homeworkId,
    }: {
      studyRoomId: number;
      homeworkId: number;
    }) => repository.student.markDone(studyRoomId, homeworkId),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.listBase(variables.studyRoomId),
      });
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.detail(
          variables.studyRoomId,
          variables.homeworkId
        ),
      });
    },
  });
};

/** 체크 해제(시안 t-lesson.html 체크 토글). */
export const useUnmarkStudentHomeworkDone = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      studyRoomId,
      homeworkId,
    }: {
      studyRoomId: number;
      homeworkId: number;
    }) => repository.student.unmarkDone(studyRoomId, homeworkId),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.listBase(variables.studyRoomId),
      });
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.detail(
          variables.studyRoomId,
          variables.homeworkId
        ),
      });
    },
  });
};

type StudentHomeworkPayload = {
  studyRoomId: number;
  homeworkStudentId: number;
  homeworkId: number;
  content: string;
};

// 학생이 제출한 과제 삭제
export const useRemoveStudentHomework = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ studyRoomId, homeworkStudentId }: StudentHomeworkPayload) =>
      repository.student.deleteSubmission(studyRoomId, homeworkStudentId),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.detail(
          variables.studyRoomId,
          variables.homeworkId
        ),
      });
    },
  });
};

// 학생이 제출한 과제 수정
export const useUpdateStudentHomework = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      studyRoomId,
      homeworkStudentId,
      content,
    }: StudentHomeworkPayload) =>
      repository.student.updateSubmission(studyRoomId, homeworkStudentId, {
        content,
      }),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: StudentHomeworkQueryKey.detail(
          variables.studyRoomId,
          variables.homeworkId
        ),
      });
    },
  });
};
