import { StudyNoteQueryKey } from '@/entities/study-note';
import {
  type LessonInfoPayload,
  teachingNoteKeys,
  teachingNoteRepository,
} from '@/entities/teaching-note';
import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

export const useLessonInfoQuery = (studyRoomId: number) =>
  useQuery({
    queryKey: teachingNoteKeys.lessonInfo(studyRoomId),
    queryFn: () => teachingNoteRepository.getLessonInfo(studyRoomId),
  });

export const useTeacherLessonInfoQuery = (studyRoomId: number) =>
  useQuery({
    queryKey: teachingNoteKeys.teacherLessonInfo(studyRoomId),
    queryFn: () => teachingNoteRepository.getTeacherLessonInfo(studyRoomId),
  });

/** 선생님이 그 방 학생 한 명의 메모(응답의 myMemo)까지 읽는다(D-129). 방 구성원이 아닌 학생 id 는 서버가 거절한다. */
export const useTeacherStudentMemoQuery = (
  studyRoomId: number,
  studentId: number | undefined
) =>
  useQuery({
    queryKey: teachingNoteKeys.teacherLessonInfo(studyRoomId, studentId),
    queryFn: () =>
      teachingNoteRepository.getTeacherLessonInfo(studyRoomId, studentId),
    enabled: studentId !== undefined,
  });

/** 수업노트별 같이 푼 문제. 노트 id 마다 한 번씩 읽는다. */
export const useNoteProblemsQueries = (
  role: 'student' | 'teacher',
  teachingNoteIds: number[]
) =>
  useQueries({
    queries: teachingNoteIds.map((id) => ({
      queryKey: teachingNoteKeys.problems(role, id),
      queryFn: () => teachingNoteRepository.getNoteProblems(role, id),
    })),
  });

/**
 * 수업노트 한 건의 판서 사진(boards)·참고 링크(links). 이미 있는 backendExtras.noteAttachments 를 한 키로 공유한다.
 * 열린 수업 영상 칸과 판서 장수가 같은 요청 하나를 쓰고, 접힌 수업의 썸네일·요약은 수업마다 1건씩 더 읽는다(캐시로 중복 없음).
 */
export const useNoteAttachmentsQuery = (teachingNoteId: number | null) =>
  useQuery({
    queryKey: ['lesson', 'note-links', teachingNoteId],
    queryFn: () => backendExtras.noteAttachments(teachingNoteId as number),
    enabled: teachingNoteId !== null,
  });

export const useNoteBoardUrls = (teachingNoteId: number) => {
  const query = useNoteAttachmentsQuery(teachingNoteId);
  return {
    isPending: query.isPending,
    data: query.data?.boards.map((board) => board.url),
  };
};

export const useSaveMemoMutation = (studyRoomId: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      teachingNoteRepository.saveMemo(studyRoomId, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: teachingNoteKeys.lessonInfo(studyRoomId),
      });
    },
  });
};

export const useSaveLessonInfoMutation = (studyRoomId: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LessonInfoPayload) =>
      teachingNoteRepository.saveLessonInfo(studyRoomId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: teachingNoteKeys.teacherLessonInfo(studyRoomId),
      });
    },
  });
};

export const useCreateShareLinkMutation = (
  role: 'teacher' | 'student' = 'teacher'
) =>
  useMutation({
    mutationFn: (teachingNoteId: number) =>
      role === 'student'
        ? teachingNoteRepository.createStudentShareLink(teachingNoteId)
        : teachingNoteRepository.createShareLink(teachingNoteId),
  });

export const useAttachProblemMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { teachingNoteId: number; challengeId: number }) =>
      teachingNoteRepository.attachProblem(input.teachingNoteId, {
        challengeId: input.challengeId,
        solvedTogether: true,
        memo: null,
      }),
    onSuccess: async (_result, input) => {
      await queryClient.invalidateQueries({
        queryKey: teachingNoteKeys.problems('teacher', input.teachingNoteId),
      });
    },
  });
};

export const useStudentReviewSummaryQuery = (studentId: number) =>
  useQuery({
    queryKey: teachingNoteKeys.reviewSummary(studentId),
    queryFn: () => teachingNoteRepository.getStudentReviewSummary(studentId),
  });

export const useWeeklyQuestionMutation = (studyRoomId: number) =>
  useMutation({
    mutationFn: (input: { title: string; content: string }) =>
      teachingNoteRepository.askWeeklyQuestion(studyRoomId, input),
  });

/** 판서 사진을 올려 수업노트로 만든다. 끝나면 수업노트 목록을 다시 읽어 새 줄이 보인다. */
export const useUploadBoardPhotosMutation = (studyRoomId: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) =>
      teachingNoteRepository.createBoardPhotoNote({ studyRoomId, files }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: StudyNoteQueryKey.all });
    },
  });
};
