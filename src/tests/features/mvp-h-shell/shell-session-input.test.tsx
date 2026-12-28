import { LevelGuestShell } from '@/features/app-shell/components/level-guest-shell';
import { GlobalRoleNavigationShell } from '@/features/dashboard/components/global-role-navigation-shell';
import { AppShell } from '@/shared/components/app-shell/app-shell';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const viewer = vi.hoisted(() => ({
  status: 'loading',
  member: null as { role: string } | null,
  path: '/declarations/new',
}));
const session = vi.hoisted(() => () => ({
  status: viewer.status,
  member: viewer.member,
}));

vi.mock('next/navigation', () => ({ usePathname: () => viewer.path }));
vi.mock('@/providers', () => ({ useSession: session }));
vi.mock('@/providers/session/session-context', () => ({ useSession: session }));
vi.mock('@/features/app-shell/hooks/use-shell-nav', () => ({
  useShellNav: () => ({ sidebar: [], tabs: [], footer: [], subtitle: '' }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));
vi.mock('@/features/app-shell/components/app-sidebar', () => ({
  AppSidebar: () => <aside data-testid="odok-sidebar" />,
}));
vi.mock('@/features/app-shell/components/app-top-bar', () => ({
  AppTopBar: () => <header data-testid="odok-topbar" />,
}));
vi.mock('@/features/app-shell/components/app-tab-bar', () => ({
  AppTabBar: () => <nav data-testid="odok-tabbar" />,
}));
vi.mock('@/features/tutorial/components/tutorial-guide', () => ({
  TutorialGuide: () => null,
}));
vi.mock('@/features/dashboard/components/dashboard-sidebar', () => ({
  DashboardSidebar: () => <aside data-testid="legacy-sidebar" />,
}));

vi.mock('@/features/app-shell/components/public-tab-bar', () => ({
  PublicTabBar: () => null,
}));
vi.mock('@/features/app-shell/components/public-home-cta-bar', () => ({
  PublicHomeCtaBar: () => null,
}));
vi.mock('@/features/dashboard/components/role-bottom-navigation', () => ({
  RoleBottomNavigation: () => null,
}));

/** 실제 화면처럼 루트 틀(GlobalRoleNavigationShell) 안에 공개 틀(AppShell)을 둔다. */
const RootAndAppShell = ({ children }: { children: React.ReactNode }) => (
  <GlobalRoleNavigationShell>
    <AppShell>{children}</AppShell>
  </GlobalRoleNavigationShell>
);

type Who = 'ROLE_STUDENT' | 'ROLE_TEACHER' | null;

const settle = (who: Who) => {
  viewer.status = who ? 'authenticated' : 'unauthenticated';
  viewer.member = who ? { role: who } : null;
};

/** 로그인 확인 전에 글을 치고, 확인 뒤에도 같은 칸에 글이 남는지 본다. */
const typeThenSettle = (
  Shell: (props: { children: React.ReactNode }) => React.ReactNode,
  who: Who
) => {
  const ui = () => (
    <Shell>
      <input aria-label="칸" />
    </Shell>
  );
  const view = render(ui());
  const field = screen.getByLabelText('칸');
  fireEvent.change(field, { target: { value: '확인 전에 친 글' } });
  settle(who);
  view.rerender(ui());
  expect(screen.getByLabelText('칸')).toBe(field);
  expect(screen.getByLabelText('칸')).toHaveValue('확인 전에 친 글');
};

const WHO: [string, Who][] = [
  ['학생', 'ROLE_STUDENT'],
  ['선생님', 'ROLE_TEACHER'],
  ['비회원', null],
];

describe('T-SHL-INPUT 로그인 확인이 끝나도 쓰던 글이 남는다', () => {
  beforeEach(() => {
    viewer.status = 'loading';
    viewer.member = null;
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  describe.each([
    ['앱 틀 주소', '/declarations/new'],
    ['공개 GNB 주소(D-154)', '/consult'],
  ])('%s', (_label, path) => {
    it.each(WHO)('%s', (_name, who) => {
      vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
      viewer.path = path;
      typeThenSettle(RootAndAppShell, who);
    });
  });

  // 선생님은 막힘 화면이 본문을 대신하므로(의도) 학생·비회원만 본다.
  it.each(WHO.filter(([, who]) => who !== 'ROLE_TEACHER'))(
    '레벨 테스트 틀: %s',
    (_name, who) => {
      viewer.path = '/level';
      typeThenSettle(LevelGuestShell, who);
    }
  );

  it('틀 모양: 학생 앱 틀·폰 풀이 화면·공개 GNB·옛 틀', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    settle('ROLE_STUDENT');
    viewer.path = '/declarations/new';
    const view = render(<AppShell>본문</AppShell>);
    expect(document.querySelector('[data-odok-shell]')).toHaveAttribute(
      'data-private-role',
      'ROLE_STUDENT'
    );
    expect(screen.getByTestId('odok-sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('odok-tabbar')).toBeInTheDocument();
    expect(screen.queryByTestId('legacy-sidebar')).toBeNull();

    viewer.path = '/open-challenge/1';
    view.rerender(<AppShell>본문</AppShell>);
    expect(screen.queryByTestId('odok-tabbar')).toBeNull();
    expect(document.querySelector('[data-shell-body]')).not.toHaveClass(
      'max-shell:flex-1'
    );

    viewer.path = '/consult';
    view.rerender(<AppShell>본문</AppShell>);
    expect(document.querySelector('[data-odok-shell]')).toBeNull();
    expect(screen.queryByTestId('odok-sidebar')).toBeNull();
    expect(screen.queryByTestId('legacy-sidebar')).toBeNull();

    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', '');
    view.rerender(<AppShell>본문</AppShell>);
    expect(screen.getByTestId('legacy-sidebar')).toBeInTheDocument();
  });
});
