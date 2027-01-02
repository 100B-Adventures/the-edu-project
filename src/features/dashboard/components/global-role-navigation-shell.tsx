'use client';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';

import { PublicHomeCtaBar } from '@/features/app-shell/components/public-home-cta-bar';
import { PublicTabBar } from '@/features/app-shell/components/public-tab-bar';
import {
  isAuthedPublicFrameRoute,
  isGuestAppShellRoute,
  isPublicFrameRoute,
  isSoloInviteRoute,
} from '@/features/app-shell/model/public-frame';
import { useMemberSwitchCount } from '@/providers/session/hooks/use-member-switch-count';
import { useSession } from '@/providers/session/session-context';
import { cn } from '@/shared/lib';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { routeSlot } from '@/shared/lib/route-slot';

import { RoleBottomNavigation } from './role-bottom-navigation';

export const GlobalRoleNavigationShell = ({
  children,
}: {
  children: ReactNode;
}) => {
  const session = useSession();
  const role = session.member?.role;
  const pathname = usePathname();
  // 회원이 빠지거나 바뀌면 본문 칸을 새로 만든다(앞 사람의 입력·조회 결과를 버린다). 처음 확인은 세지 않는다.
  const bodyKey = useMemberSwitchCount();
  // 비회원 공개 8화면의 1023 이하 아래 탭(FDD §19.5). 셸을 끄면 그리지 않는다.
  const showPublicTabBar =
    isMvpHShellEnabled() &&
    session.status === 'unauthenticated' &&
    isPublicFrameRoute(pathname);

  const shellRole =
    isMvpHShellEnabled() && (role === 'ROLE_STUDENT' || role === 'ROLE_TEACHER')
      ? role
      : null;

  if (isSoloInviteRoute(pathname)) {
    return (
      <div
        key={bodyKey}
        className="mt-header-height flex flex-col"
        data-root-content
      >
        {routeSlot(children)}
      </div>
    );
  }

  // D-154: 로그인한 학생·선생님이 공개 화면(홈·커뮤니티 등)을 볼 때는 공개 GNB 틀과 공개 아래 탭(로그인 칸만 내 학습/교무실)을 쓴다.
  if (shellRole && isAuthedPublicFrameRoute(pathname)) {
    return (
      <>
        <div
          key={bodyKey}
          className="mt-header-height flex flex-col"
          data-root-content
        >
          {routeSlot(children)}
        </div>
        {/* 시안 3.1.9 home.html: 홈은 아래 탭 없이 떠 있는 CTA 막대 하나만 둔다(D-155, R12 F01). */}
        {pathname === '/' ? (
          <PublicHomeCtaBar />
        ) : (
          <PublicTabBar authedRole={shellRole} />
        )}
      </>
    );
  }

  // mvp-h shell: 켜면 학생·선생님의 하단 메뉴는 OdokgongShell 의 하단 탭이 그린다.
  if (shellRole) {
    // 로그인 확인 뒤 틀이 바뀌어도 본문이 다시 마운트되지 않게, 아래 갈래와 같은 자리(첫 칸 div)에 둔다.
    return (
      <>
        <div
          key={bodyKey}
          className="contents"
        >
          {routeSlot(children)}
        </div>
      </>
    );
  }

  return (
    <>
      <div
        key={bodyKey}
        className={cn(
          'flex flex-col',
          !(
            isMvpHShellEnabled() &&
            session.status === 'unauthenticated' &&
            isGuestAppShellRoute(pathname)
          ) && 'mt-header-height',
          role === 'ROLE_STUDENT' &&
            'shell:pb-0 pb-[calc(var(--spacing-control-xl)+var(--spacing-section-gap-mobile)+env(safe-area-inset-bottom))]',
          (role === 'ROLE_TEACHER' || role === 'ROLE_PARENT') &&
            'tablet:pb-0 pb-[calc(var(--spacing-control-xl)+var(--spacing-section-gap-mobile)+env(safe-area-inset-bottom))]'
        )}
        data-root-content
      >
        {routeSlot(children)}
      </div>
      <RoleBottomNavigation role={role} />
      {showPublicTabBar && (
        <>{pathname === '/' ? <PublicHomeCtaBar /> : <PublicTabBar />}</>
      )}
    </>
  );
};
