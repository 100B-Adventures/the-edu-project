import { PUBLIC } from '@/shared/constants';

import type { NavItem } from './nav-config';
import { SHELL_CAPABILITIES, type ShellCapability } from './shell-capabilities';

/**
 * 비회원 공개 틀(FDD v3.0.7 §19.5 W-1, 시안 v3.0.3 home.html:221·_shell.js NAV.anon).
 * 1024 이상 위 GNB 메뉴 5개, 1023 이하 아래 탭 5칸. 능력이 false 인 항목은 그리지 않는다.
 */
type Capabilities = Record<ShellCapability, boolean>;

/** 공개 8화면 경로: 홈·레벨·프로그램·전자책·피드·노트·로그인·고민상담. */
const PUBLIC_FRAME_ROUTE =
  /^\/(?:community(?:\/.*)?|courses(?:\/[^/]+)?|library|ebook|consult|level|login|declarations\/.*)?$/;

export const isPublicFrameRoute = (pathname: string | null | undefined) =>
  pathname != null && PUBLIC_FRAME_ROUTE.test(pathname);

export type PublicGnbLink = { label: string; href: string };

/** GNB 메뉴 5개(시안 순서). 전자책·레벨 테스트는 능력이 true 일 때만. */
export const buildPublicGnbLinks = (
  capabilities: Capabilities = SHELL_CAPABILITIES
): PublicGnbLink[] => [
  { label: '58일 프로그램', href: PUBLIC.COURSE.LIST },
  { label: '커뮤니티', href: PUBLIC.COMMUNITY.BASE },
  ...(capabilities.ebookLibrary
    ? [{ label: '전자책', href: '/ebook' }]
    : []),
  { label: '고민상담', href: PUBLIC.CONSULT.INDEX },
  ...(capabilities.levelTest
    ? [{ label: '58일 레벨 테스트', href: '/level' }]
    : []),
];

/**
 * 1023 이하 GNB 햄버거. 탭 5칸에 못 들어가는 두 진입로(58일 프로그램·고민상담)만 담는다.
 * 시안에 없는 칸(FDD §19.5 ④, X12).
 */
export const buildPublicMenuLinks = (): PublicGnbLink[] => [
  { label: '58일 프로그램', href: PUBLIC.COURSE.LIST },
  { label: '고민상담', href: PUBLIC.CONSULT.INDEX },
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
  capabilities: Capabilities = SHELL_CAPABILITIES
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
    tab('login', '로그인', PUBLIC.CORE.LOGIN, 'login', /^\/login(\/.*)?$/),
  ].filter((value): value is NavItem => value !== null);
