'use client';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';

import { OdokgongShell } from '@/features/app-shell/components/odokgong-shell';
import { ImpersonationBanner } from '@/features/impersonation/components/impersonation-banner';
import { useSession } from '@/providers/session/session-context';
import { SessionGuard } from '@/providers/session/session-guard';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

import { DashboardSidebar } from './dashboard-sidebar';
import { DashboardAppHeader } from './header/dashboard-app-header';

type DashboardPrivateShellProps = {
  children: ReactNode;
  initialRole?: string;
  initialMemberName?: string;
  impersonation: {
    active: boolean;
    expiresAt: number;
  };
};

export const DashboardPrivateShell = ({
  children,
  initialRole,
  initialMemberName = '',
  impersonation,
}: DashboardPrivateShellProps) => {
  const session = useSession();
  const pathname = usePathname();
  // 노트 쓰기는 폰에서 위·아래 앱 막대를 숨긴다(시안 solve.html 390: 쓰기 도구가 맨 아래).
  const noteWriteRoute =
    /^\/dashboard\/student\/unit-notes\/\d+\/write\/?$/.test(pathname);
  const role = session.member?.role ?? initialRole;
  const memberName = session.member?.name ?? initialMemberName;
  const isStudent = role === 'ROLE_STUDENT';
  const usesTabletRail = role === 'ROLE_TEACHER' || role === 'ROLE_PARENT';

  // mvp-h shell: 켜면 학생·선생님만 새 앱 틀. 학부모·관리자와 끈 상태는 아래 기존 틀 그대로.
  if (
    isMvpHShellEnabled() &&
    (role === 'ROLE_STUDENT' || role === 'ROLE_TEACHER')
  ) {
    return (
      <SessionGuard>
        <ImpersonationBanner
          active={impersonation.active}
          memberName={memberName || '대상 회원'}
          expiresAt={impersonation.expiresAt}
        />
        <OdokgongShell
          role={role}
          hideMobileChrome={noteWriteRoute}
        >
          <main
            data-private-app-shell
            data-private-role={role}
          >
            {children}
          </main>
        </OdokgongShell>
      </SessionGuard>
    );
  }

  return (
    <SessionGuard>
      <main
        className={`bg-system-background desktop:pl-sidebar-width flex min-h-screen flex-col ${isStudent ? 'shell:pl-sidebar-width' : usesTabletRail ? 'tablet:pl-sidebar-rail-width' : 'shell:pl-sidebar-rail-width'}`}
        data-private-app-shell
        data-private-role={role}
      >
        <DashboardSidebar />
        <ImpersonationBanner
          active={impersonation.active}
          memberName={memberName || '대상 회원'}
          expiresAt={impersonation.expiresAt}
        />
        {role && (
          <DashboardAppHeader
            role={role}
            initialMemberName={memberName}
          />
        )}
        <div className="w-full">{children}</div>
      </main>
    </SessionGuard>
  );
};
