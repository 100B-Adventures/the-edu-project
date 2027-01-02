import { PRIVATE, PUBLIC } from '@/shared/constants';

import type { NavItem } from './nav-config';
import { SHELL_CAPABILITIES, type ShellCapability } from './shell-capabilities';

/**
 * 비회원 공개 틀(FDD v3.0.7 §19.5 W-1, 시안 v3.0.3 home.html:221·_shell.js NAV.anon).
 * 1024 이상 위 GNB 메뉴 5개, 1023 이하 아래 탭 5칸. 능력이 false 인 항목은 그리지 않는다.
 */
type Capabilities = Record<ShellCapability, boolean>;

/** 공개 8화면 경로: 홈·레벨·프로그램·전자책·피드·노트·로그인·고민상담. */
const PUBLIC_FRAME_ROUTE =
  /^\/(?:community(?:\/.*)?|courses(?:\/[^/]+)?|program|library|ebook|consult|level|login|declarations\/.*)?$/;

export const isPublicFrameRoute = (pathname: string | null | undefined) =>
  pathname != null && PUBLIC_FRAME_ROUTE.test(pathname);

/**
 * D-154: 로그인한 학생·선생님도 홈·커뮤니티·프로그램·전자책·상담은 공개 GNB 틀로 본다(대시보드 사이드바를 띄우지 않는다).
 * 작성·수정(`/community/notes/new`)·내 서재·레벨 테스트·선언 작성은 대시보드 틀에 남는다.
 */
const AUTHED_PUBLIC_FRAME_ROUTE =
  /^\/(?:community(?:\/notes\/\d+)?|courses(?:\/[^/]+)?|program|ebook|consult)?$/;

export const isAuthedPublicFrameRoute = (pathname: string | null | undefined) =>
  pathname != null && AUTHED_PUBLIC_FRAME_ROUTE.test(pathname);

/**
 * 로그인해야 들어가는 앱 주소. 로그인 여부를 아직 모르는 동안(`loading`) 이 주소에서는 공개 틀·'로그인' 링크를 그리지 않는다
 * (N-14: 로그인한 학생이 화면을 열 때마다 공개 홈 틀이 0.5초쯤 먼저 보였다). 공개 화면 주소는 해당 없다.
 */
const PRIVATE_APP_ROUTE =
  /^\/(?:dashboard|study-rooms|mypage|points|notifications|settings|onboarding|learning|tree|friends|study-note|pay-done|parent|admin)(?:\/.*)?$/;

export const isPrivateAppRoute = (pathname: string | null | undefined) =>
  pathname != null && PRIVATE_APP_ROUTE.test(pathname);

/**
 * 비회원에게 위 공개 GNB 대신 앱 틀(왼쪽 메뉴·위 막대, LevelGuestShell)을 쓰는 주소. 시안 library.html 은 손님도 앱 틀을 본다.
 * 학생 화면 막힘(_shell.js gate, role=anon)도 둘러보기 앱 틀이다. 미들웨어 rewrite 라 서버는 `/login-required`, 브라우저는 원래 주소를 본다.
 */
const GUEST_APP_SHELL_ROUTE =
  /^\/(?:library(?:\/.*)?|login-required|dashboard\/student(?:\/.*)?|mypage|notifications)$/;

export const isGuestAppShellRoute = (pathname: string | null | undefined) =>
  pathname != null && GUEST_APP_SHELL_ROUTE.test(pathname);

/**
 * 수업 초대장과 그 오류 화면: 사이드 메뉴와 아래 탭 없이 로고만 둔 가운데 한 칸(시안 3.1.12 pub.invite).
 * 선생님 초대(`/invite/[token]`, 시안 pub.tinvite)도 같다. 도전·기수 초대는 해당 없다.
 */
const SOLO_INVITE_ROUTE =
  /^\/invite(-return|\/(?!success|challenge|cohort)[^/]+)?\/?$/;

export const isSoloInviteRoute = (pathname: string | null | undefined) =>
  pathname != null && SOLO_INVITE_ROUTE.test(pathname);

export type PublicGnbLink = { label: string; href: string };

/**
 * GNB 메뉴(시안 3.1.9 home.html:311): 공부 방법·학생 노트(홈 앵커)·책·프로그램·1:1 수업·무료 레벨 테스트.
 * 커뮤니티는 요청 B0-3(12-06) 예외로 그대로 둔다. 전자책·레벨 테스트는 능력이 true 일 때만.
 */
export const buildPublicGnbLinks = (
  capabilities: Capabilities = SHELL_CAPABILITIES
): PublicGnbLink[] => [
  { label: '공부 방법', href: '/#b6' },
  { label: '학생 노트', href: '/#b8' },
  { label: '커뮤니티', href: PUBLIC.COMMUNITY.BASE },
  ...(capabilities.ebookLibrary
    ? [{ label: '책·프로그램', href: '/ebook' }]
    : [{ label: '58일 프로그램', href: '/program' }]),
  { label: '1:1 수업', href: '/teachers' },
  ...(capabilities.levelTest
    ? [{ label: '무료 레벨 테스트', href: '/level' }]
    : []),
];

/**
 * 1023 이하 GNB 햄버거. 탭 5칸에 못 들어가는 진입로(58일 프로그램)만 담는다.
 * 고민상담은 위 메뉴·햄버거에서 뺀다(PRD 3.1.9 AC-82f, 화면 /consult 자체는 그대로).
 */
export const buildPublicMenuLinks = (): PublicGnbLink[] => [
  { label: '58일 프로그램', href: '/program' },
];

const tab = (
  key: string,
  label: string,
  href: string,
  icon: NavItem['icon'],
  match: RegExp,
  tabLabel?: string
): NavItem => ({ key, label, href, icon, match, tabLabel });

/** 비회원 아래 탭 5칸(시안 _shell.js:56 NAV.anon.tabs): 홈·커뮤니티·전자책·레벨 테스트·로그인. */
export const buildPublicTabs = (
  capabilities: Capabilities = SHELL_CAPABILITIES,
  authedRole?: 'ROLE_STUDENT' | 'ROLE_TEACHER'
): NavItem[] =>
  [
    tab('home', '홈', '/', 'home', /^\/$/),
    tab(
      'community',
      '커뮤니티',
      PUBLIC.COMMUNITY.BASE,
      'community',
      /^\/(community|declarations)(\/.*)?$/
    ),
    capabilities.ebookLibrary
      ? tab('ebook', '전자책', '/ebook', 'ebook', /^\/(library|ebook)(\/.*)?$/)
      : null,
    capabilities.levelTest
      ? tab(
          'level',
          '레벨 테스트',
          '/level',
          'level',
          /^\/level(\/.*)?$/,
          '레벨 테스트'
        )
      : null,
    authedRole === 'ROLE_TEACHER'
      ? tab(
          'entry',
          '교무실',
          PRIVATE.DASHBOARD.TEACHER,
          'students',
          /^\/dashboard\/teacher(\/.*)?$/
        )
      : authedRole === 'ROLE_STUDENT'
        ? tab(
            'entry',
            '내 학습',
            PRIVATE.DASHBOARD.STUDENT,
            'learn',
            /^\/dashboard\/student(\/.*)?$/
          )
        : tab(
            'login',
            '로그인',
            PUBLIC.CORE.LOGIN,
            'login',
            /^\/login(\/.*)?$/
          ),
  ].filter((value): value is NavItem => value !== null);
