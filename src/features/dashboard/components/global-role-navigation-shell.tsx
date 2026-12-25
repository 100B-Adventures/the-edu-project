'use client';

import { Fragment, type ReactNode } from 'react';

import { usePathname } from 'next/navigation';

import { PublicHomeCtaBar } from '@/features/app-shell/components/public-home-cta-bar';
import { PublicTabBar } from '@/features/app-shell/components/public-tab-bar';
import {
  isAuthedPublicFrameRoute,
  isGuestAppShellRoute,
  isPublicFrameRoute,
} from '@/features/app-shell/model/public-frame';
import { useSession } from '@/providers/session/session-context';
import { cn } from '@/shared/lib';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

import { RoleBottomNavigation } from './role-bottom-navigation';

export const GlobalRoleNavigationShell = ({
  children,
}: {
  children: ReactNode;
}) => {
  // children 은 서버가 흘려보내는 조각이라 늦게 올 수 있다. div 바로 아래에 두면 Next 15.5 에 든 React 가
  // 기다렸다 다시 그릴 때 그 div 를 한 칸 어긋나게 짝지어 #418 이 난다(react#35494). key 있는 Fragment 가 그 기다림을 받는다.
  const slot = <Fragment key="route-slot">{children}</Fragment>;
  const session = useSession();
  const role = session.member?.role;
  const pathname = usePathname();
  // 비회원 공개 8화면의 1023 이하 아래 탭(FDD §19.5). 셸을 끄면 그리지 않는다.
  const showPublicTabBar =
    isMvpHShellEnabled() &&
    session.status === 'unauthenticated' &&
    isPublicFrameRoute(pathname);

  const shellRole =
    isMvpHShellEnabled() && (role === 'ROLE_STUDENT' || role === 'ROLE_TEACHER')
      ? role
      : null;

  // D-154: 로그인한 학생·선생님이 공개 화면(홈·커뮤니티 등)을 볼 때는 공개 GNB 틀과 공개 아래 탭(로그인 칸만 내 학습/교무실)을 쓴다.
  if (shellRole && isAuthedPublicFrameRoute(pathname)) {
    return (
      <>
        <div
          className="mt-header-height flex flex-col"
          data-root-content
        >
          {slot}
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
    return <>{children}</>;
  }

  return (
    <>
      <div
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
        {slot}
      </div>
      <RoleBottomNavigation role={role} />
      {showPublicTabBar && (
        <>{pathname === '/' ? <PublicHomeCtaBar /> : <PublicTabBar />}</>
      )}
    </>
  );
};
