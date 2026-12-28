import type * as React from 'react';
import type * as ReactDomClient from 'react-dom/client';
import type * as ReactDomServer from 'react-dom/server';

import { LevelGuestShell } from '@/features/app-shell/components/level-guest-shell';
import { OdokgongShell } from '@/features/app-shell/components/odokgong-shell';
import { AppShell } from '@/shared/components/app-shell';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GlobalRoleNavigationShell } from './global-role-navigation-shell';

const mocks = vi.hoisted(() => ({
  session: {
    status: 'unauthenticated' as string,
    member: null as { role: string } | null,
  },
  pathname: '/library',
}));

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));
// 아래 둘은 안에서 node_modules 의 React 를 hook 으로 쓴다. 다른 React 로 켜는 이 시험에서는 태그로 바꾼다.
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: never }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('lucide-react', () => ({ ChevronLeft: () => null }));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));
vi.mock('@/features/app-shell/model/shell-sub', () => ({
  useShellSubValue: () => '',
}));
vi.mock('@/features/app-shell/model/tabs', () => ({
  buildPublicTabs: () => [],
}));
vi.mock('@/providers/session/hooks/use-member-switch-count', () => ({
  useMemberSwitchCount: () => 0,
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => mocks.session,
}));
vi.mock('@/providers', () => ({ useSession: () => mocks.session }));
vi.mock('@/features/dashboard/components/dashboard-sidebar', () => ({
  DashboardSidebar: () => null,
}));
// OdokgongShell 은 그대로 켜고, 안에서 hook 을 쓰는 조각만 비운다.
vi.mock('@/features/app-shell/hooks/use-shell-nav', () => ({
  useShellNav: () => ({ sidebar: [], footer: [], tabs: [], subtitle: '' }),
}));
vi.mock('@/features/app-shell/components/app-sidebar', () => ({
  AppSidebar: () => null,
}));
vi.mock('@/features/app-shell/components/app-top-bar', () => ({
  AppTopBar: () => null,
}));
vi.mock('@/features/app-shell/components/app-tab-bar', () => ({
  AppTabBar: () => null,
}));
vi.mock('@/features/tutorial/components/tutorial-guide', () => ({
  TutorialGuide: () => null,
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({ isMvpHShellEnabled: () => true }));
vi.mock('@/features/app-shell/components/public-tab-bar', () => ({
  PublicTabBar: () => null,
}));
vi.mock('@/features/app-shell/components/public-home-cta-bar', () => ({
  PublicHomeCtaBar: () => null,
}));
vi.mock('./role-bottom-navigation', () => ({
  RoleBottomNavigation: () => null,
}));

// 브라우저에서 도는 것은 node_modules 의 React 가 아니라 Next 에 든 React 다. 결함이 그 판에만 있어 그것으로 켠다.
const load = createRequire(import.meta.url);
const { lazy, startTransition, useEffect } = load(
  'next/dist/compiled/react'
) as typeof React;
const { hydrateRoot } = load(
  'next/dist/compiled/react-dom/client'
) as typeof ReactDomClient;
const { renderToString } = load(
  'next/dist/compiled/react-dom/server'
) as typeof ReactDomServer;

/** 서버가 흘려보내는 화면 조각이 아직 안 온 상태. 레이아웃의 children 이 lazy 노드로 온다. */
const lateChildren = (node: React.ReactNode) =>
  lazy(() =>
    Promise.resolve({ default: node as never })
  ) as unknown as React.ReactNode;

const hydrate = async (
  Shell: (props: {
    children: React.ReactNode;
  }) => React.ReactNode = GlobalRoleNavigationShell
) => {
  // 화면 연결(hydration)이 끝나 effect 가 돈 것을 본다. 서버 HTML 만으로는 참이 안 된다.
  let connected = false;
  const Probe = () => {
    useEffect(() => {
      connected = true;
    }, []);
    return null;
  };
  const content = (
    <div className="content">
      <p>본문</p>
      <Probe />
    </div>
  );
  const container = document.createElement('div');
  document.body.appendChild(container);
  container.innerHTML = renderToString(<Shell>{content}</Shell>);
  const errors: unknown[] = [];
  // act() 안에서는 React 가 멈춘 작업을 다시 잇지 않아 브라우저 결함이 안 난다. 브라우저처럼 전환으로 켠다.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
  startTransition(() => {
    hydrateRoot(container, <Shell>{lateChildren(content)}</Shell>, {
      onRecoverableError: (error) => errors.push(error),
    });
  });
  await vi.waitFor(() => expect(connected).toBe(true), { timeout: 10_000 });
  return { container, errors };
};

describe('GlobalRoleNavigationShell hydration', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
    mocks.session = { status: 'unauthenticated', member: null };
    mocks.pathname = '/library';
  });

  it('T-HYD-1 화면 조각이 늦게 와도 서버가 그린 화면을 버리지 않는다(비회원 /library)', async () => {
    const { container, errors } = await hydrate();

    expect(errors).toEqual([]);
    expect(container.textContent).toBe('본문');
  });

  it('T-HYD-2 로그인 학생이 공개 화면을 열 때도 같다', async () => {
    mocks.session = {
      status: 'authenticated',
      member: { role: 'ROLE_STUDENT' },
    };
    mocks.pathname = '/';

    const { errors } = await hydrate();

    expect(errors).toEqual([]);
  });

  it('T-HYD-3 공개 화면 틀(AppShell)도 같다', async () => {
    const { errors } = await hydrate(AppShell);

    expect(errors).toEqual([]);
  });

  it('T-HYD-4 비회원 /library 가 지나는 틀(LevelGuestShell)도 같다', async () => {
    const { container, errors } = await hydrate(LevelGuestShell);

    expect(errors).toEqual([]);
    expect(container.textContent).toContain('본문');
  });

  it('T-HYD-5 로그인 화면 공통 틀(OdokgongShell)도 같다', async () => {
    const { container, errors } = await hydrate(({ children }) => (
      <OdokgongShell role="ROLE_STUDENT">{children}</OdokgongShell>
    ));

    expect(errors).toEqual([]);
    expect(container.textContent).toBe('본문');
  });

  // 틀이 children 을 그대로 넘기는 갈래. 늦는 조각의 대기가 틀 컴포넌트에서 일어나 바깥 요소의 짝이 안 어긋난다.
  // 바깥에 요소를 두고 켜서, 감싸지 않아도 되는 근거를 시험으로 둔다.
  it.each([
    [
      '틀 없는 화면(OdokgongShell bare)',
      ({ children }: { children: React.ReactNode }) => (
        <OdokgongShell
          role="ROLE_STUDENT"
          bare
        >
          {children}
        </OdokgongShell>
      ),
      '/dashboard/student',
    ],
  ])('T-HYD-6 그대로 넘기는 갈래: %s', async (_name, Shell, pathname) => {
    mocks.session = {
      status: 'authenticated',
      member: { role: 'ROLE_STUDENT' },
    };
    mocks.pathname = pathname;

    const { container, errors } = await hydrate(({ children }) => (
      <div className="outer">
        <Shell>{children}</Shell>
      </div>
    ));

    expect(errors).toEqual([]);
    expect(container.textContent).toBe('본문');
    // 틀이 요소를 더하지 않고 그대로 넘긴 갈래를 지났는지 구조로 본다.
    expect(container.querySelector('.outer > .content')).not.toBeNull();
  });

  it('T-HYD-6 역할 화면(GlobalRoleNavigationShell)은 배치에 안 잡히는 한 겹만 둔다', async () => {
    mocks.session = {
      status: 'authenticated',
      member: { role: 'ROLE_STUDENT' },
    };
    mocks.pathname = '/dashboard/student';

    const { container, errors } = await hydrate(({ children }) => (
      <div className="outer">
        <GlobalRoleNavigationShell>{children}</GlobalRoleNavigationShell>
      </div>
    ));

    expect(errors).toEqual([]);
    expect(container.textContent).toBe('본문');
    expect(
      container.querySelector('.outer > .contents > .content')
    ).not.toBeNull();
  });

  // AppShell 은 로그인 확인 전후로 본문 자리를 지키려고 `contents` 두 겹을 늘 둔다(배치에는 안 잡힌다).
  it('T-HYD-6 로그인 상태의 공개 화면(AppShell)은 배치에 안 잡히는 두 겹만 둔다', async () => {
    mocks.session = {
      status: 'authenticated',
      member: { role: 'ROLE_STUDENT' },
    };
    mocks.pathname = '/';

    const { container, errors } = await hydrate(({ children }) => (
      <div className="outer">
        <AppShell>{children}</AppShell>
      </div>
    ));

    expect(errors).toEqual([]);
    expect(container.textContent).toBe('본문');
    expect(
      container.querySelector('.outer > .contents > .contents > .content')
    ).not.toBeNull();
  });
});
