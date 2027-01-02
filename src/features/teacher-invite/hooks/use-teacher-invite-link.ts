import { shellKeys } from '@/entities/shell';
import {
  type TeacherInviteIssue,
  teacherInviteRepository,
} from '@/entities/teacher-invite';
import { StudyRoomsQueryKey } from '@/features/study-rooms/api/room.query.keys';
import { useMemberStore } from '@/store';
import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { isAxiosError } from 'axios';

const STATE_KEY = ['teacher-invite-state'] as const;
const LINK_KEY = 'teacher-invite-link';

const stateQuery = (queryClient: QueryClient) => ({
  queryKey: STATE_KEY,
  queryFn: async () => {
    const before = queryClient.getQueryData<{ mode: string }>(STATE_KEY);
    const state = await teacherInviteRepository.state();
    // 연결된 것을 처음 알았으면 학생 구분(혼자, 수업)도 다시 읽는다.
    if (state.mode === 'CONNECTED' && before?.mode !== 'CONNECTED') {
      void queryClient.invalidateQueries({ queryKey: shellKeys.track() });
    }
    // 수락됐으면 만든 링크는 더 쓸 수 없다.
    if (state.mode === 'CONNECTED') {
      queryClient.setQueriesData({ queryKey: [LINK_KEY] }, null);
    }
    return state;
  },
});

/** 선생님 연결 상태. 화면에 다시 들어오거나 창이 앞으로 오면 서버에서 다시 읽는다. */
export const useTeacherInviteState = () => {
  const queryClient = useQueryClient();
  const state = useQuery({
    ...stateQuery(queryClient),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  // 처음 확인하기 전에는 캐시 값을 믿지 않는다. 그 뒤의 재조회는 화면을 바꾸지 않고 한다.
  const checking =
    state.isPending || (state.isFetching && !state.isFetchedAfterMount);
  return {
    data: state.data,
    isSuccess: state.isSuccess,
    refetch: state.refetch,
    checking,
    failed: state.isError && !state.data,
  };
};

const reloadRooms = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: StudyRoomsQueryKey.studentList });

/**
 * 학생이 만든 선생님 초대 링크. 서버는 상태 조회에 링크를 주지 않아, 만든 링크를 캐시에 두고
 * 마이페이지, 학생 홈, 선생님 연결 화면이 같이 본다.
 */
export const useTeacherInviteLink = ({
  onIssued,
  onRevoked,
}: {
  onIssued?: () => void;
  /** null = 취소 뒤 연결 상태를 못 읽었다. */
  onRevoked?: (connected: boolean | null) => void;
} = {}) => {
  const queryClient = useQueryClient();
  const memberId = useMemberStore((state) => state.member?.id);
  const key = [LINK_KEY, memberId ?? null];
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
        await reloadRooms(queryClient);
        await queryClient.invalidateQueries({ queryKey: STATE_KEY });
      }
    },
  });
  const revoke = useMutation({
    mutationFn: teacherInviteRepository.revoke,
    // 칸이 연결된 모습으로 바뀌어도 불리도록 호출 쪽이 아니라 여기서 알린다.
    onSuccess: async () => {
      queryClient.setQueryData(key, null);
      await reloadRooms(queryClient);
      // 취소는 이미 수락된 초대에는 아무 일도 하지 않는다. 연결 여부를 확인하고 알린다.
      const state = await queryClient
        .fetchQuery({ ...stateQuery(queryClient), staleTime: 0 })
        .catch(() => null);
      onRevoked?.(state ? state.mode === 'CONNECTED' : null);
    },
  });
  const expired =
    !!link.data && new Date(link.data.expiresAt).getTime() <= Date.now();

  return { invite: expired ? null : link.data, expired, issue, revoke };
};
