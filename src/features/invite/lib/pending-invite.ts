/*
 * 카카오 로그인·가입을 다녀오는 동안 초대 토큰을 이 탭에만 잠깐 적어 둔다.
 * 선생님 초대 토큰은 카카오로 가는 주소(state)에 싣지 않는다. 밖의 서버와 접속 기록에 남기 때문이다.
 * 돌아오는 주소는 토큰이 없는 INVITE_RETURN_PATH 하나다.
 */
export type PendingInvite = { kind: 'teacher' | 'study-room'; token: string };

export const INVITE_RETURN_PATH = '/invite-return';

const KEY = 'odok:pending-invite';
const VALID_MS = 30 * 60 * 1000;

export const savePendingInvite = (invite: PendingInvite) => {
  try {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...invite, savedAt: Date.now() })
    );
  } catch {
    // 저장소를 못 쓰는 브라우저는 초대 링크를 다시 열어 이어 간다.
  }
};

export const readPendingInvite = (): PendingInvite | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { kind, token, savedAt } = JSON.parse(raw);
    if (
      (kind !== 'teacher' && kind !== 'study-room') ||
      typeof token !== 'string' ||
      !token ||
      !(Date.now() - savedAt < VALID_MS)
    ) {
      return null;
    }
    return { kind, token };
  } catch {
    return null;
  }
};

export const clearPendingInvite = () => {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // 못 지워도 유효 시간이 지나면 읽지 않는다.
  }
};

export const pendingInvitePath = ({ kind, token }: PendingInvite) =>
  kind === 'teacher'
    ? `/invite/${encodeURIComponent(token)}`
    : `/invite?token=${encodeURIComponent(token)}`;
