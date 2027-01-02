/*
 * 카카오 로그인·가입을 다녀오는 동안 초대 토큰을 이 탭에만 잠깐 적어 둔다.
 * 선생님 초대 토큰은 카카오로 가는 주소(state)에 싣지 않는다. 밖의 서버와 접속 기록에 남기 때문이다.
 * 돌아오는 주소는 토큰이 없는 INVITE_RETURN_PATH 하나다.
 */
export type PendingInvite = {
  kind: 'teacher' | 'study-room';
  token: string;
  /** 초대장에서 참여하기를 눌러 카카오로 간 경우. 돌아온 초대장이 한 번 참여한다. */
  join?: boolean;
};

export const INVITE_RETURN_PATH = '/invite-return';
/** 수업 초대에서 떠난 길. 적어 둔 초대를 잃어도 가입 화면이 학생 초대였음을 안다. */
export const CLASS_INVITE_RETURN_PATH = `${INVITE_RETURN_PATH}?kind=class`;
/**
 * 참여하기를 누르고 카카오로 간 왕복의 돌아올 주소. 이 주소로 왔을 때만 "돌아오면 참여"를 쓴다.
 * 이메일 로그인, 로그인 만료, 직접 연 주소에는 이 표시가 없다.
 */
export const KAKAO_JOIN_RETURN_PATH = `${CLASS_INVITE_RETURN_PATH}&via=kakao`;

const KEY = 'odok:pending-invite';
const JOIN_KEY = 'odok:join-on-return';
const VALID_MS = 30 * 60 * 1000;
// 돌아온 직후에만 쓴다. 초대장이 못 뜬 채 남은 표시가 뒤에 온 사람을 참여시키지 않게.
const JOIN_VALID_MS = 2 * 60 * 1000;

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
    const { kind, token, join, savedAt } = JSON.parse(raw);
    if (
      (kind !== 'teacher' && kind !== 'study-room') ||
      typeof token !== 'string' ||
      !token ||
      !(Date.now() - savedAt < VALID_MS)
    ) {
      return null;
    }
    return join === true ? { kind, token, join } : { kind, token };
  } catch {
    return null;
  }
};

/**
 * 초대장이 다시 열렸으면 앞의 "돌아오면 참여"는 끝까지 가지 않은 것이다(카카오를 그만뒀다).
 * 같은 탭을 다른 사람이 이어 쓸 수 있어, 초대만 남기고 참여 뜻은 버린다.
 */
export const dropJoinIntent = () => {
  const pending = readPendingInvite();
  if (!pending?.join) return;
  savePendingInvite({ kind: pending.kind, token: pending.token });
};

export const clearPendingInvite = () => {
  try {
    window.sessionStorage.removeItem(KEY);
    window.sessionStorage.removeItem(JOIN_KEY);
  } catch {
    // 못 지워도 유효 시간이 지나면 읽지 않는다.
  }
};

/** 돌아온 화면에 "이 초대장은 한 번 참여한다"를 넘긴다. */
export const markJoinOnReturn = (token: string) => {
  try {
    window.sessionStorage.setItem(
      JOIN_KEY,
      JSON.stringify({ token, at: Date.now() })
    );
  } catch {
    // 못 적으면 참여하기를 직접 누른다.
  }
};

/** 한 번 꺼내면 지운다. 다른 초대장의 표시는 버린다. */
export const takeJoinOnReturn = (token: string) => {
  try {
    const raw = window.sessionStorage.getItem(JOIN_KEY);
    if (!raw) return false;
    window.sessionStorage.removeItem(JOIN_KEY);
    const marked = JSON.parse(raw);
    return marked.token === token && Date.now() - marked.at < JOIN_VALID_MS;
  } catch {
    return false;
  }
};

export const pendingInvitePath = ({ kind, token }: PendingInvite) =>
  kind === 'teacher'
    ? `/invite/${encodeURIComponent(token)}`
    : `/invite?token=${encodeURIComponent(token)}`;
