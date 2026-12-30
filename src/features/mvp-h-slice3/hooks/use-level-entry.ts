import { useShellTrackQuery } from '@/features/app-shell/hooks/use-shell-track';
import { useSession } from '@/providers/session/session-context';

/**
 * 레벨 테스트로 보낼 수 있는 사람인지. 1:1 학생에게 레벨 테스트는 막힌 화면이다(LevelGuestShell).
 * unknown = 아직 모른다(버튼을 그리지 않는다), error = 학생 구분을 못 읽었다(다시 시도), teacher = 선생님(역시 막힌 화면),
 * session-error = 로그인 상태를 못 읽었다(다시 시도).
 */
export const useLevelEntry = () => {
  const { status, member, refresh } = useSession();
  const isStudent = member?.role === 'ROLE_STUDENT';
  const query = useShellTrackQuery(isStudent);
  const track = query.data?.track;
  const sessionFailed = status === 'error';
  const unknown =
    status === 'loading' || (status === 'authenticated' && !member);
  const state = sessionFailed
    ? 'session-error'
    : unknown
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
  // 다시 읽기가 끝나는 시점을 알 수 있게 약속을 돌려준다(읽는 동안 화면을 두는 쪽이 쓴다).
  // 학생 구분은 로그인된 뒤에만 읽는다. 그 전(세션 실패, 세션을 다시 묻는 중)의 다시 시도는 세션을 읽는다.
  const retry = async () => {
    await (status === 'authenticated' ? query.refetch() : refresh());
  };
  return { state, retry } as const;
};
export type LevelEntryState = ReturnType<typeof useLevelEntry>['state'];
