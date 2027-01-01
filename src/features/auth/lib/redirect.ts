import { PRIVATE, PUBLIC } from '@/shared/constants/route';

/**
 * 로그인 후 복귀(redirect) 관련 순수 함수 모음.
 *
 * 배경: 도전장 링크(`/invite/challenge/{token}`)에서 비로그인 사용자가
 * "가입하고 도전 받기" / "로그인"을 누르면 `?redirect=`로 원래 경로를 들고
 * 회원가입·로그인·역할선택(select-role)을 거쳐 그 경로로 되돌아가야 한다.
 * 스터디룸 초대 흐름이 이미 쓰고 있는 `token`/`from` 파라미터와 의미가 섞이지
 * 않도록 별도 파라미터명(`redirect`)을 쓴다.
 */

/**
 * 오픈 리다이렉트 가드: 앱 내부 절대경로(`/...`)만 허용한다.
 * 프로토콜 상대경로(`//`)·외부 URL(`http(s):`)·백슬래시 트릭은 차단.
 */
export const sanitizeRedirect = (raw?: string | null): string | null => {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  // 브라우저는 주소의 탭·줄바꿈을 지우고 역슬래시를 슬래시로 읽어 `//밖` 이 될 수 있다.
  if (/[\p{Cc}\\]/u.test(raw)) return null;
  return raw;
};

/** 역할별 기본 착지. MVP-H 셸을 켠 학생만 승인 시안의 내 학습으로 보낸다. */
export const resolveRoleDestination = (
  role: string | null | undefined,
  shellEnabled: boolean
): string => {
  if (role !== 'ROLE_STUDENT') return '/dashboard';
  return shellEnabled ? '/dashboard/student' : '/learning';
};

/**
 * 스터디룸 초대 링크로 들어와 로그인한 사람이 거치는 앱 안 주소. /dashboard 가 역할을 보고 수락 화면으로 잇는다.
 * token 은 인코딩해 쿼리 값으로만 싣는다(주소의 앞부분은 늘 앱 안 경로다).
 */
export const buildInviteAcceptPath = (token: string): string =>
  `/dashboard?token=${encodeURIComponent(token)}`;

/**
 * /dashboard?token= 에서 보낼 곳. 수락은 학생 화면(useInviteTokenHandler)이 한다.
 * 선생님·학부모는 참여할 수 없다는 화면을, 관리자는 관리자 홈을 본다. 그 밖(역할 미정)은 null.
 */
export const resolveInviteEntry = (
  role: string | null | undefined,
  token: string
): string | null => {
  if (role === 'ROLE_STUDENT') {
    return `${PRIVATE.DASHBOARD.STUDENT}?token=${encodeURIComponent(token)}`;
  }
  if (role === 'ROLE_TEACHER' || role === 'ROLE_PARENT') {
    return PUBLIC.CORE.INVITE.ERROR('ROLE_NOT_MATCH');
  }
  if (role === 'ROLE_ADMIN') return PRIVATE.ADMIN.HOME;
  return null;
};

/**
 * 프로필을 안 만든 회원을 보낼 프로필 화면 주소. 수업 초대 token 과 안전한 복귀 경로(redirect, from)를 잇는다.
 * 로그인 화면으로 되돌리는 값은 버린다.
 */
export const buildSelectRolePath = ({
  token,
  redirect,
  from,
}: {
  token?: string | null;
  redirect?: string | string[] | null;
  from?: string | string[] | null;
}): string => {
  const params: string[] = [];
  if (token) params.push(`token=${encodeURIComponent(token)}`);
  const back = resolveAuthedLoginTarget({
    home: '',
    candidates: [redirect, from],
  });
  if (back) params.push(`redirect=${encodeURIComponent(back)}`);
  return params.length ? `/select-role?${params.join('&')}` : '/select-role';
};

/**
 * 로그인 성공 후 이동할 목적지를 계산한다.
 * - token(스터디룸 초대)이 있으면 다른 복귀 경로보다 앞선다. 프로필 미완성 회원은 그 화면의 레이아웃(RoleRedirect)이 token 째 select-role 로 보낸다.
 * - ROLE_MEMBER(프로필 미완성): select-role 로 보내되, 안전한 redirect 가 있으면
 *   쿼리로 함께 들고 가 프로필 완성 후 이어서 복귀할 수 있게 한다.
 * - 그 외: 안전한 redirect 우선, 없으면 역할별 기본 랜딩(roleDest).
 */
export const resolveLoginDestination = ({
  role,
  redirectTo,
  roleDest,
  token,
}: {
  role: 'ROLE_MEMBER' | string | null | undefined;
  redirectTo?: string | null;
  roleDest: string;
  token?: string | null;
}): string => {
  if (token) return buildInviteAcceptPath(token);
  const safeRedirect = sanitizeRedirect(redirectTo);
  if (role === 'ROLE_MEMBER') {
    return safeRedirect
      ? `/select-role?redirect=${encodeURIComponent(safeRedirect)}`
      : '/select-role';
  }
  return safeRedirect ?? roleDest;
};

/**
 * 세션 조회가 로그인 성공을 먼저 감지했을 때의 이동 경로를 계산한다.
 * 로그인 mutation과 세션 provider가 서로 다른 목적지로 이동시키지 않도록
 * redirect/from 처리와 역할별 기본 경로를 한 규칙으로 맞춘다.
 */
export const resolveSessionLoginDestination = ({
  role,
  token,
  redirect,
  from,
  shellEnabled = false,
}: {
  role: 'ROLE_MEMBER' | string | null | undefined;
  token?: string | null;
  redirect?: string | null;
  from?: string | null;
  shellEnabled?: boolean;
}): string => {
  return resolveLoginDestination({
    role,
    token,
    redirectTo: redirect ?? from,
    roleDest: resolveRoleDestination(role, shellEnabled),
  });
};

/**
 * 회원가입 완료 후 로그인 페이지로 넘어갈 때 붙일 쿼리스트링을 만든다.
 * token(스터디룸 초대)·from·redirect(도전장 등 복귀 경로)를 있는 것만 담는다.
 */
/**
 * 카카오(OAuth) 로그인 버튼이 붙일 `state` 파라미터의 각 조각을 계산한다.
 *
 * 배경(Codex 교차 리뷰): 이메일 로그인/회원가입 경로는 도전장 등 복귀 경로를
 * `redirect` 쿼리 파라미터로 받지만, 카카오 버튼은 `token`(스터디룸 초대)·`from`
 * 만 state 에 실어 보내 `redirect` 가 유실됐다. 백엔드(OAuthStateContext/
 * PostLoginRedirectHandler)는 이미 `from` 값을 select-role·홈 경로에 그대로
 * 복원해주므로, `redirect` 가 있고 `from` 이 없으면 `redirect` 를 `from` 자리에
 * 실어 기존 배선을 그대로 재사용한다. `from` 이 이미 명시돼 있으면(스터디룸 초대
 * 흐름 등) 그 값을 그대로 우선한다.
 */
export const resolveOAuthFrom = ({
  from,
  redirect,
}: {
  from?: string | null;
  redirect?: string | null;
}): string | null => {
  if (from) return from;
  return sanitizeRedirect(redirect);
};

/**
 * OAuth 로그인 후 `/dashboard?from=...`로 착지했을 때 소비할 복귀 경로를 계산한다.
 *
 * 배경(Codex 2차 교차 리뷰): 기존 카카오 회원은 백엔드 `NormalRedirectHandler`가
 * `/dashboard?from=...`로 리다이렉트하는데, 대시보드 진입 지점에서 `from`을 그대로
 * `decodeURIComponent` 후 `startsWith('/')`로만 검사해 `sanitizeRedirect`가 막는
 * 프로토콜 상대경로(`//evil.com`) 같은 오픈 리다이렉트 케이스를 놓치고 있었다. 신규
 * 회원 select-role 경로(`resolveLoginDestination`)와 동일하게 `sanitizeRedirect`를
 * 거치도록 통일한다.
 *
 * `from` 값은 URL 인코딩된 채로 전달되므로 먼저 `decodeURIComponent`를 시도하고,
 * 디코딩 실패(잘못된 `%` 시퀀스 등) 시에도 예외를 던지지 않고 null을 반환한다.
 */
export const resolveDashboardFromRedirect = (
  from?: string | null
): string | null => {
  if (!from) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(from);
  } catch {
    return null;
  }
  return sanitizeRedirect(decoded);
};

/**
 * 로그인이 이미 된 사람이 /login 에 왔을 때 보낼 곳.
 * 카카오 콜백은 /dashboard?from=<가드가 붙인 /login?from=...> 로 착지해 다시 /login 으로 되돌려 보낸다(D-154 실측:
 * 상단은 프로필, 본문은 로그인 폼). from·redirect·returnUrl 중 안전한 앱 내부 경로를 쓰되 /login 자신은 제외하고,
 * 없으면 역할별 대시보드(home)로 보낸다.
 */
export const resolveAuthedLoginTarget = ({
  home,
  candidates,
}: {
  home: string;
  candidates: Array<string | string[] | null | undefined>;
}): string => {
  for (const raw of candidates) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const safe = resolveDashboardFromRedirect(value);
    if (safe && !/^\/login(?:[/?#]|$)/.test(safe)) return safe;
  }
  return home;
};

export const buildPostSignupLoginQuery = ({
  inviteToken,
  from,
  redirect,
}: {
  inviteToken?: string | null;
  from?: string | null;
  redirect?: string | null;
}): string => {
  const params = new URLSearchParams();
  if (inviteToken) params.set('token', inviteToken);
  if (from) params.set('from', from);
  if (redirect) params.set('redirect', redirect);
  return params.toString();
};
