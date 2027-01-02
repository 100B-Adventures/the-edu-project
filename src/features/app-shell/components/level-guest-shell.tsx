'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useSession } from '@/providers/session/session-context';
import { cn } from '@/shared/lib';
import { ChevronLeft } from 'lucide-react';

import { useShellTrackQuery } from '../hooks/use-shell-track';
import type { NavItem } from '../model/nav-config';
import { buildPublicTabs } from '../model/public-frame';
import { useShellSubValue } from '../model/shell-sub';
import { NavIcon } from './nav-icon';
import { OdokLogo } from './odok-logo';
import { ShellFrame } from './shell-frame';
import { StudentGate } from './student-gate';

const tabs = buildPublicTabs();
const browseItems = tabs.filter((item) =>
  ['home', 'community', 'ebook'].includes(item.key)
);
const levelItem = tabs.find((item) => item.key === 'level');
const loginItem = tabs.find((item) => item.key === 'login');

const GuestNavLink = ({ item }: { item: NavItem }) => {
  const pathname = usePathname();
  const active = item.match.test(pathname);
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'min-h-touch-min gap-content-gap rounded-card font-body2-heading flex items-center px-3 transition-colors duration-100',
        active ? 'bg-odok-key text-odok-ink' : 'text-gray-9 hover:bg-gray-1'
      )}
    >
      <NavIcon
        name={item.icon}
        className="size-5"
      />
      {item.label}
    </Link>
  );
};

const BackLink = ({ href }: { href: string }) => (
  <Link
    href={href}
    aria-label="뒤로"
    className="min-h-touch-min min-w-touch-min text-gray-12 inline-flex items-center justify-center"
  >
    <ChevronLeft
      size={22}
      aria-hidden="true"
    />
  </Link>
);

/** 승인 시안 level.html 의 비회원 앱 틀. 공개 탐색 링크와 로그인은 그대로 보존한다. */
export const LevelGuestShell = ({
  children,
  title = '레벨 테스트',
  subtitle,
  backHref,
  guestFooter,
  allowOneToOne = false,
  otherMemberBody,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string | null;
  /** 있으면 위 막대 왼쪽에 뒤로 화살표를 둔다(시안 library 390: 뒤로 · 내 서재). 학생·선생님이 아닌 계정은 본문 위에 둔다. */
  backHref?: string;
  /** 비회원 틀에서만 그리는 아래쪽 요소(아래 탭). 로그인한 역할 셸은 자기 탭이 있어 그리지 않는다. */
  guestFooter?: ReactNode;
  /** 1:1 학생도 본문을 여는 화면(내 서재·장 읽기). 레벨 테스트는 막는 것이 기본값이다. */
  allowOneToOne?: boolean;
  /** 학생·선생님이 아닌 로그인 계정에게 본문 대신 보일 것. 로그인을 권하는 화면에만 쓴다. */
  otherMemberBody?: ReactNode;
}) => {
  const session = useSession();
  // 부제를 안 주면 화면이 올린 글(레벨 테스트의 서버 기수 이름)을 쓴다.
  const shellSub = useShellSubValue();
  const sub = subtitle === undefined ? shellSub : subtitle;
  const role = session.member?.role;
  // R15-12: 로그인한 계정(보호자·관리자 포함)은 비회원 틀(로그인 버튼·둘러보기 사이드바) 대신 바깥 AppShell 이 씌운 자기 틀을 쓴다.
  const track = useShellTrackQuery(role === 'ROLE_STUDENT').data?.track;
  // 로그인 확인이 끝나 비회원 틀이 걷혀도 본문(children)은 같은 자리에 남는다(쓰던 답·글 보존).
  const isMember = Boolean(session.member);
  const isOtherMember =
    isMember && role !== 'ROLE_STUDENT' && role !== 'ROLE_TEACHER';
  // 시안 level.html Shell.mount roles=[anon,free,paid]: 선생님·1:1 학생은 막힘 화면(_shell.js gate), 본문은 그리지 않는다.
  // 내 서재(library)는 유저플로우 v3.1.24 화면 표의 역할에 1:1 이 들어 있어 allowOneToOne 으로 연다(산 책은 누구나 읽는다).
  const gate = !isMember ? null : role === 'ROLE_TEACHER' ? (
    <StudentGate kind="teacher" />
  ) : track === 'ONE' && !allowOneToOne ? (
    <StudentGate
      kind="other"
      role="one"
    />
  ) : null;
  // 공개 그룹 레이아웃(AppShell)이 로그인한 계정에게 이미 틀(메뉴·막대)을 씌운다.
  // 여기서 한 번 더 씌우면 위 막대가 두 줄로 겹친다(디자인 QA 묶음 D). 그래서 로그인하면 `contents` 로 빠진다.
  return (
    <ShellFrame
      rootProps={
        isMember
          ? { className: 'contents' }
          : {
              className:
                'bg-gray-white shell:pl-odok-sidebar-width min-h-screen',
              'data-odok-shell': true,
              'data-level-guest-shell': true,
            }
      }
      bodyProps={{ className: isMember ? 'contents' : 'w-full' }}
      before={
        isOtherMember && backHref ? (
          // 보호자·관리자의 바깥 틀에는 화면마다의 뒤로와 제목이 없다. 본문 위에 같은 줄을 둔다.
          <div
            className="px-appbar-pad-x-mobile shell:px-appbar-pad-x gap-content-gap flex items-center"
            // 시안 library.html 은 흰 바탕이다.
            data-white-page
          >
            <BackLink href={backHref} />
            <p className="font-headline2-heading text-gray-12 truncate">
              {title}
            </p>
          </div>
        ) : (
          !isMember && (
            <>
              <aside
                className="bg-gray-white border-gray-3 px-sidebar-pad-x py-sidebar-pad-y w-odok-sidebar-width shell:flex fixed top-0 bottom-0 left-0 z-(--z-layer-chrome) hidden flex-col border-r"
                data-testid="level-guest-sidebar"
              >
                <Link
                  href="/"
                  aria-label="오독공 홈으로"
                  className="min-h-touch-min mb-content-gap inline-flex items-center px-2"
                >
                  <OdokLogo />
                </Link>
                <p className="font-caption-heading text-gray-8 mb-content-gap px-2">
                  둘러보기
                </p>
                <nav
                  aria-label="공개 주요 메뉴"
                  className="gap-inline-gap flex flex-col"
                >
                  {browseItems.map((item) => (
                    <GuestNavLink
                      key={item.key}
                      item={item}
                    />
                  ))}
                  {levelItem && (
                    <>
                      <p className="font-caption-heading text-gray-8 mt-block-gap px-2">
                        오독공
                      </p>
                      <GuestNavLink item={levelItem} />
                    </>
                  )}
                </nav>
                {loginItem && (
                  <nav
                    aria-label="로그인"
                    className="border-gray-3 pt-content-gap mt-auto flex flex-col border-t"
                  >
                    <GuestNavLink item={loginItem} />
                  </nav>
                )}
              </aside>

              <header
                className="bg-gray-white border-gray-3 h-odok-topbar-height-mobile shell:h-odok-topbar-height px-appbar-pad-x-mobile shell:px-appbar-pad-x sticky top-0 z-(--z-layer-chrome) flex items-center justify-between border-b"
                data-testid="level-guest-topbar"
              >
                <div className="gap-content-gap flex min-w-0 items-center">
                  {/* 시안 _shell.js: 제목 없는 화면(bare)의 폰 머리에는 로고가 온다. 넓은 폭은 사이드바 로고. */}
                  {!title && (
                    <Link
                      href="/"
                      aria-label="오독공 홈으로"
                      className="shell:hidden min-h-touch-min inline-flex items-center"
                    >
                      <OdokLogo />
                    </Link>
                  )}
                  {backHref && <BackLink href={backHref} />}
                  <div className="min-w-0">
                    <p className="font-headline2-heading text-gray-12 truncate">
                      {title}
                    </p>
                    {sub && (
                      <p className="font-caption-normal text-gray-9 truncate">
                        {sub}
                      </p>
                    )}
                  </div>
                </div>
                <Link
                  href="/login"
                  className="bg-odok-ink text-gray-white min-h-touch-min rounded-card font-body2-heading inline-flex items-center px-4"
                >
                  로그인
                </Link>
              </header>
            </>
          )
        )
      }
      after={!isMember && guestFooter}
    >
      {gate ?? (isOtherMember ? (otherMemberBody ?? children) : children)}
    </ShellFrame>
  );
};
