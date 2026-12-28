'use client';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';

import { TutorialGuide } from '@/features/tutorial/components/tutorial-guide';

import { type ShellRole, useShellNav } from '../hooks/use-shell-nav';
import { shellSurfaceFor } from '../model/shell-surface';
import { AppSidebar } from './app-sidebar';
import { AppTabBar } from './app-tab-bar';
import { AppTopBar } from './app-top-bar';
import { ShellFrame, type ShellFrameProps } from './shell-frame';

type OdokgongShellProps = {
  role: ShellRole;
  children: ReactNode;
  /** 상세 화면이면 상단 바에 뒤로 버튼. */
  back?: boolean;
  /** 풀이 화면처럼 틀을 빼고 본문만 그릴 때. */
  bare?: boolean;
  /** 풀이 화면처럼 자체 머리·아래 막대를 쓰면 1023 이하 앱 크롬만 숨긴다. */
  hideMobileChrome?: boolean;
};

type FrameOptions = {
  role: ShellRole;
  pathname: string | null;
  back?: boolean;
  hideMobileChrome?: boolean;
};

/** 사이드바·상단 바·첫날 할 일. */
const ChromeBefore = ({
  role,
  back,
  hideTopBar,
  hideMobileChrome,
}: {
  role: ShellRole;
  back: boolean;
  hideTopBar: boolean;
  hideMobileChrome: boolean;
}) => {
  const nav = useShellNav(role);
  return (
    <>
      <AppSidebar
        items={nav.sidebar}
        footer={nav.footer}
        role={role}
        subtitle={nav.subtitle}
      />
      <div
        className={
          hideMobileChrome ? 'max-shell:hidden shell:contents' : 'contents'
        }
      >
        {!hideTopBar && (
          <AppTopBar
            role={role}
            back={back}
          />
        )}
      </div>
      {/* 1024 미만의 접힌 '첫날 할 일'은 이 자리(머리 줄 아래)에 흐름으로 놓여 아래 단추·탭을 덮지 않는다. 펼치면 떠 있는 서랍이다. */}
      {role === 'ROLE_STUDENT' && <TutorialGuide />}
    </>
  );
};

const ChromeTabs = ({ role }: { role: ShellRole }) => (
  <AppTabBar items={useShellNav(role).tabs} />
);

/** 앱 틀의 바깥·본문 속성과 틀 조각. 틀이 바뀌는 화면(AppShell)이 같은 뼈대에 끼워 쓴다. */
export const odokgongFrame = ({
  role,
  pathname,
  back = false,
  hideMobileChrome = false,
}: FrameOptions): ShellFrameProps => {
  const surface = shellSurfaceFor(pathname);
  return {
    rootProps: {
      className: `${surface.white ? 'bg-gray-white' : 'bg-system-background'} shell:pl-odok-sidebar-width shell:before:content-[''] shell:before:w-odok-sidebar-width shell:before:bg-gray-white shell:before:border-gray-3 shell:before:pointer-events-none shell:before:absolute shell:before:inset-y-0 shell:before:left-0 shell:before:border-r max-shell:flex max-shell:flex-col relative min-h-screen`,
      'data-odok-shell': true,
      'data-private-role': role,
    },
    // 하단 탭은 sticky(시안·A234, fixed 아님)라 본문 흐름 맨 아래에 놓인다. 본문이 짧으면 flex-1 로 탭이 화면 아래로 밀린다.
    bodyProps: {
      className: hideMobileChrome ? 'w-full' : 'max-shell:flex-1 w-full',
      'data-shell-body': true,
    },
    before: (
      <ChromeBefore
        role={role}
        back={back}
        hideTopBar={surface.hideTopBar}
        hideMobileChrome={hideMobileChrome}
      />
    ),
    after: !hideMobileChrome && !surface.hideTabBar && (
      <ChromeTabs role={role} />
    ),
  };
};

/**
 * 오독공 앱 틀(FDD v3.0.2 §5.1). 1024 이상은 왼쪽 사이드바 208 + 상단 바 64,
 * 미만(태블릿 포함)은 상단 바 56 + 하단 탭 64. 학생·선생님만 쓰고 학부모·관리자는 기존 틀이다.
 * 클래스 이름은 기존 AppShell(공개 페이지용)과 겹치지 않게 OdokgongShell 이다.
 */
export const OdokgongShell = ({
  role,
  children,
  back = false,
  bare = false,
  hideMobileChrome = false,
}: OdokgongShellProps) => {
  const pathname = usePathname();

  if (bare) return <>{children}</>;

  return (
    <ShellFrame {...odokgongFrame({ role, pathname, back, hideMobileChrome })}>
      {children}
    </ShellFrame>
  );
};
