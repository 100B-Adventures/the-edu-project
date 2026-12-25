import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { useSession } from '@/providers/session/session-context';

/**
 * 레벨 테스트로 보낼 수 있는 사람인지. 1:1 학생에게 레벨 테스트는 막힌 화면이다(LevelGuestShell).
 * unknown = 아직 모른다(버튼을 그리지 않는다), error = 학생 구분을 못 읽었다(다시 시도), teacher = 선생님(역시 막힌 화면).
 */
export const useLevelEntry = () => {
  const { status, member } = useSession();
  const isStudent = member?.role === 'ROLE_STUDENT';
  const query = useShellTrackQuery(isStudent);
  const track = query.data?.track;
  const unknown =
    status === 'loading' ||
    status === 'error' ||
    (status === 'authenticated' && !member);
  const state = unknown
    ? 'unknown'
    : member?.role === 'ROLE_TEACHER'
      ? 'teacher'
      : !isStudent
        ? 'level'
        : track
          ? track === 'ONE'
            ? 'one'
            : 'level'
          : query.isError
            ? 'error'
            : 'unknown';
  return { state, retry: () => void query.refetch() } as const;
};
