import {
  type TeacherInviteIssue,
  teacherInviteRepository,
} from '@/entities/teacher-invite';
import { useMemberStore } from '@/store';
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { isAxiosError } from 'axios';

export const TEACHER_INVITE_STATE_KEY = ['teacher-invite-state'] as const;

/**
 * 학생이 만든 선생님 초대 링크. 서버는 상태 조회에 링크를 주지 않아, 만든 링크를 캐시에 두고
 * 마이페이지, 학생 홈, 선생님 연결 화면이 같이 본다.
 */
export const useTeacherInviteLink = (onIssued?: () => void) => {
  const queryClient = useQueryClient();
  const memberId = useMemberStore((state) => state.member?.id);
  const key = ['teacher-invite-link', memberId ?? null];
  const link = useQuery<TeacherInviteIssue | null>({
    queryKey: key,
    // 읽어 오는 곳이 없는 값이다. 만들기와 취소가 채운다.
    queryFn: skipToken,
    initialData: null,
    gcTime: Infinity,
  });
  const issue = useMutation({
    mutationFn: teacherInviteRepository.issue,
    onSuccess: (issued) => {
      queryClient.setQueryData(key, issued);
      onIssued?.();
    },
    onError: async (error) => {
      // 그 사이에 선생님이 연결됐다. 상태와 수업을 다시 읽어 연결된 화면을 보인다.
      if (
        isAxiosError(error) &&
        error.response?.data?.code === 'STUDENT_ALREADY_CONNECTED'
      ) {
        await queryClient.invalidateQueries({
          queryKey: TEACHER_INVITE_STATE_KEY,
        });
      }
    },
  });
  const revoke = useMutation({
    mutationFn: teacherInviteRepository.revoke,
    onSuccess: () => queryClient.setQueryData(key, null),
  });
  const expired =
    !!link.data && new Date(link.data.expiresAt).getTime() <= Date.now();

  return { invite: expired ? null : link.data, expired, issue, revoke };
};
