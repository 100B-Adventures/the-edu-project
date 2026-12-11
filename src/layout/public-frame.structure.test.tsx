import { GlobalRoleNavigationShell } from '@/features/dashboard/components/global-role-navigation-shell';
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Header } from './header';

const mocks = vi.hoisted(() => ({
  pathname: '/',
  member: null as null | { role: string; name: string },
  status: 'unauthenticated' as 'unauthenticated' | 'authenticated' | 'loading',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/store', () => ({
  useMemberStore: (select: (s: { member: unknown }) => unknown) =>
    select({ member: mocks.member }),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({
    status: mocks.status,
    member: mocks.member,
    error: null,
    refresh: vi.fn(),
  }),
}));
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ logout: vi.fn() }),
}));
vi.mock('@/features/profile-image/hooks/use-profile-image', () => ({
  useProfileImage: () => ({ data: undefined }),
}));
vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({ data: undefined }),
}));
vi.mock('@/features/notifications/components/notification-popover', () => ({
  NotificationPopover: () => null,
}));
vi.mock('@/features/dashboard/components/role-bottom-navigation', () => ({
  RoleBottomNavigation: () => null,
}));

const renderFrame = (pathname: string) => {
  mocks.pathname = pathname;
  return render(
    <>
      <Header />
      <GlobalRoleNavigationShell>
        <main>본문</main>
      </GlobalRoleNavigationShell>
    </>
  );
};

const labelsOf = (root: HTMLElement) =>
  within(root)
    .getAllByRole('link')
    .map((a) => a.textContent);

/** FDD v3.0.7 §19.16 의 공개 틀 표식 3개. 공개 화면 어디서든 같은 틀이다(pub.home·level·pub.feed 포함). */
const FRAME_SCREENS = [
  ['pub.home', '/'],
  ['pub.feed', '/community'],
  ['level', '/level'],
  ['pub.login', '/login'],
] as const;

describe('W-1 공개 틀 구조 (비회원, 셸 켬)', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    mocks.member = null;
    mocks.status = 'unauthenticated';
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(FRAME_SCREENS)(
    'T-FRM-01 %s: GNB 메뉴가 시안 3.1.9 순서로(커뮤니티는 B0-3 예외) 있고 로그인·가입이 그 뒤에 온다',
    (_screen, path) => {
      const { container } = renderFrame(path);
      const gnb = screen.getByTestId('public-gnb');
      expect(labelsOf(gnb)).toEqual([
        '공부 방법',
        '학생 노트',
        '커뮤니티',
        '책·프로그램',
        '1:1 수업',
      ]);
      const login = screen.getByTestId('public-gnb-login');
      const level = screen.getByTestId('public-gnb-level');
      expect(login.getAttribute('href')).toBe('/login');
      expect(level.getAttribute('href')).toBe('/level');
      expect(level).toHaveTextContent('무료 레벨 테스트');
      expect(screen.queryByTestId('public-gnb-signup')).toBeNull();

      // 왼쪽 로고 → 메뉴 → 로그인 → 무료 레벨 테스트 (DOM 순서 = 시안 왼→오른)
      const order = [
        container.querySelector('header a[href="/"]'),
        gnb,
        login,
        level,
      ];
      order.reduce((prev, cur) => {
        expect(prev).not.toBeNull();
        expect(
          prev!.compareDocumentPosition(cur!) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
        return cur;
      });
    }
  );

  it.each(FRAME_SCREENS.filter(([, path]) => path !== '/'))(
    'T-FRM-02 %s: 아래 탭 5칸이 홈·커뮤니티·전자책·레벨 테스트·로그인 순서이고 본문 뒤에 놓인다',
    (_screen, path) => {
      renderFrame(path);
      const tabs = screen.getByTestId('public-tab-bar');
      expect(labelsOf(tabs)).toEqual([
        '홈',
        '커뮤니티',
        '전자책',
        '레벨 테스트',
        '로그인',
      ]);
      expect(
        screen.getByText('본문').compareDocumentPosition(tabs) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
  );

  it('T-FRM-02 현재 경로의 탭만 눌린 상태(aria-current)다', () => {
    renderFrame('/community');
    const current = within(screen.getByTestId('public-tab-bar'))
      .getAllByRole('link')
      .filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent)).toEqual(['커뮤니티']);
  });

  it('T-FRM-02 햄버거는 58일 프로그램만 담고 고민상담은 없다(AC-82f)', async () => {
    renderFrame('/');
    screen.getByRole('button', { name: '햄버거 메뉴' }).click();
    const links = await screen.findAllByRole('link', {
      name: /^(58일 프로그램|고민상담)$/,
    });
    expect(links.map((a) => a.textContent)).toContain('58일 프로그램');
    expect(links.map((a) => a.textContent)).not.toContain('고민상담');
  });

  it('T-FRM-02 공개 8화면 밖(예: 학습 화면 주소)에서는 아래 탭을 그리지 않는다', () => {
    renderFrame('/study-rooms/1');
    expect(screen.queryByTestId('public-tab-bar')).toBeNull();
  });

  it('T-FRM-02 홈에서만 CTA 막대(전자책·레벨 테스트 받기)가 있고 아래 탭은 없다(시안 3.1.9, R12 F01)', () => {
    renderFrame('/');
    const cta = screen.getByTestId('public-home-cta');
    expect(labelsOf(cta)).toEqual(['전자책', '레벨 테스트 받기']);
    expect(screen.queryByTestId('public-tab-bar')).toBeNull();
  });

  it('T-FRM-02 홈 밖에서는 CTA 막대가 없다', () => {
    renderFrame('/community');
    expect(screen.queryByTestId('public-home-cta')).toBeNull();
  });

  it('D-a 공개 GNB 로고는 홈("/")으로 간다', () => {
    const { container } = renderFrame('/community');
    const logo = container.querySelector('header [aria-label="오독공"]');
    expect(logo?.closest('a')?.getAttribute('href')).toBe('/');
  });

  it('T-FRM-03 로그인한 회원에게는 공개 틀(GNB 표식·아래 탭)이 없다', () => {
    mocks.member = { role: 'ROLE_MEMBER', name: '회원' };
    mocks.status = 'authenticated';
    renderFrame('/');
    expect(screen.queryByTestId('public-gnb')).toBeNull();
    expect(screen.queryByTestId('public-tab-bar')).toBeNull();
  });

  it('T-FRM-04 셸을 끄면 공개 틀이 없고 기존 머리다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    renderFrame('/');
    expect(screen.queryByTestId('public-gnb')).toBeNull();
    expect(screen.queryByTestId('public-tab-bar')).toBeNull();
    expect(screen.getByRole('link', { name: '로그인' })).toBeTruthy();
  });
});

describe('N-14 로그인 여부를 모르는 동안 깜빡임 없음', () => {
  beforeEach(() => {
    mocks.member = null;
    mocks.status = 'loading';
  });
  afterEach(() => {
    mocks.status = 'unauthenticated';
  });

  it('T-N14-1 학생 주소(/dashboard)에서는 공개 머리·로그인 링크 없이 빈 머리 자리만 있다', () => {
    const { container } = renderFrame('/dashboard/student/unit-notes');
    expect(screen.queryByRole('link', { name: '로그인' })).toBeNull();
    const header = container.querySelector('[data-global-header]');
    expect(header).toHaveAttribute('data-session', 'loading');
  });

  it('T-N14-2 공개 화면(/)은 로딩 중에도 공개 머리를 그대로 낸다(검색엔진·비회원 속도 그대로)', () => {
    renderFrame('/');
    expect(
      screen.getAllByRole('link', { name: '로그인' }).length
    ).toBeGreaterThan(0);
  });
});
