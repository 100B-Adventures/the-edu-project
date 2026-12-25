import type * as React from 'react';

import { AppShell } from '@/shared/components/app-shell';

import { createRequire } from 'node:module';
import type * as ReactDomClient from 'react-dom/client';
import type * as ReactDomServer from 'react-dom/server';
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
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => mocks.session,
}));
vi.mock('@/providers', () => ({ useSession: () => mocks.session }));
vi.mock('@/features/dashboard/components/dashboard-sidebar', () => ({
  DashboardSidebar: () => null,
}));
vi.mock('@/features/app-shell/components/odokgong-shell', () => ({
  OdokgongShell: () => null,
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
const { lazy, startTransition } = load(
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
  const content = (
    <div className="content">
      <p>본문</p>
    </div>
  );
  const container = document.createElement('div');
  document.body.appendChild(container);
  container.innerHTML = renderToString(
    <Shell>{content}</Shell>
  );
  const errors: unknown[] = [];
  // act() 안에서는 React 가 멈춘 작업을 다시 잇지 않아 브라우저 결함이 안 난다. 브라우저처럼 전환으로 켠다.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
  startTransition(() => {
    hydrateRoot(
      container,
      <Shell>{lateChildren(content)}</Shell>,
      { onRecoverableError: (error) => errors.push(error) }
    );
  });
  await new Promise((resolve) => setTimeout(resolve, 200));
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
});
