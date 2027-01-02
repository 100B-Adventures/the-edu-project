import { AppTopBar } from '@/features/app-shell/components/app-top-bar';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { OdokgongLogin } from '@/features/auth/components/odokgong-login';
import { Header } from '@/layout/header';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  logout: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/learning',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    back: vi.fn(),
    push: mocks.push,
  }),
}));

vi.mock('@/features/auth/components/login-form', () => ({
  default: () => <div data-testid="login-form">로그인 폼</div>,
}));

vi.mock('@/features/auth/components/social-login-button', () => ({
  EMAIL_LOGIN_REQUIRED_MESSAGE: '이 계정은 이메일로 로그인해 주세요.',
  default: () => <a href="https://kauth.kakao.com/">카카오로 시작하기</a>,
}));
vi.mock('@/features/app-shell/components/odok-logo', () => ({
  OdokLogo: () => <span data-testid="odok-logo">오독공</span>,
}));

vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ logout: mocks.logout }),
}));

vi.mock('@/features/notifications/components/notification-popover', () => ({
  NotificationPopover: () => <button type="button">알림</button>,
}));

vi.mock('@/features/profile-image/hooks/use-profile-image', () => ({
  useProfileImage: () => ({ data: null }),
}));

vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({ data: { balance: 1200 } }),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ session: null, status: 'unauthenticated' }),
}));

vi.mock('@/store', () => ({
  useMemberStore: (selector: (state: { member: object }) => unknown) =>
    selector({
      member: {
        id: 7,
        name: '기존 학생',
        role: 'ROLE_MEMBER',
        email: 'legacy@example.com',
      },
    }),
}));

describe('MVP-H 로그인·상단 프로필 회귀', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it('REG-H-LOGIN-01 로그인은 시안 3.1.9 가운데 좁은 카드(카카오로 시작하기)이고 이메일 로그인은 카드 안에 접혀 있다', async () => {
    const user = userEvent.setup();
    render(<OdokgongLogin />);
    const wrapper = screen.getByTestId('odokgong-login');

    expect(wrapper).toHaveClass('items-center');
    // 칸 너비는 승인 시안 3.1.12 login.html .col 440 이다.
    expect(wrapper).toHaveClass('max-w-110');
    expect(screen.queryByTestId('odok-logo')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '카카오로 시작하기' })
    ).toBeVisible();
    expect(screen.queryByTestId('login-form')).toBeNull();
    await user.click(
      screen.getByRole('button', { name: '기존 이메일 회원 로그인' })
    );
    expect(wrapper).toContainElement(screen.getByTestId('login-form'));
    // 백엔드에 없는 수단(휴대폰 번호 시작)은 그리지 않는다.
    expect(screen.queryByText('휴대폰 번호로 시작하기')).toBeNull();
  });

  it('REG-H-PROFILE-01 아바타를 누르면 기존 세 항목 메뉴가 열린다', async () => {
    const user = userEvent.setup();
    render(<AppTopBar role="ROLE_STUDENT" />);

    const trigger = screen.getByRole('button', { name: '내 정보' });
    await user.click(trigger);

    expect(screen.getByRole('menuitem', { name: '마이페이지' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: '환경설정' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: '로그아웃' })).toBeVisible();
  });

  it('REG-H-PROFILE-02 로그아웃 메뉴가 기존 로그아웃 처리를 호출한다', async () => {
    const user = userEvent.setup();
    render(<AppTopBar role="ROLE_STUDENT" />);

    await user.click(screen.getByRole('button', { name: '내 정보' }));
    await user.click(screen.getByRole('menuitem', { name: '로그아웃' }));

    expect(mocks.logout).toHaveBeenCalledTimes(1);
  });

  it('REG-H-PROFILE-03 선생님 상단 바에는 포인트·이번 주 사용을 두지 않는다(시안에 없음, 마이페이지 한 줄로 옮김 · QA C9)', () => {
    render(<AppTopBar role="ROLE_TEACHER" />);

    expect(screen.queryByText('1,200')).toBeNull();
    expect(screen.queryByText('이번 주 사용')).toBeNull();
    expect(screen.queryByText('포인트')).toBeNull();
  });

  it('REG-H-HEADER-OFF-01 셸 OFF 헤더는 기존 탐색·프로필 세 항목·카카오 의견 링크를 실제 렌더한다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    const user = userEvent.setup();
    render(<Header />);

    for (const label of [
      '오픈챌린지',
      '코스',
      '대표 멘토',
      '상담소',
      '게시판',
    ]) {
      expect(
        screen.getAllByRole('link', { name: label }).length
      ).toBeGreaterThan(0);
    }

    await user.click(screen.getByRole('button', { name: '프로필 사진' }));
    expect(screen.getByRole('menuitem', { name: '마이페이지' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: '환경설정' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: '로그아웃' })).toBeVisible();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: '햄버거 메뉴' }));
    const feedback = screen.getByRole('link', {
      name: '피드백 소중한 의견 보내기',
    });
    expect(feedback).toBeVisible();
    expect(feedback).toHaveAttribute('target', '_blank');
    expect(feedback.getAttribute('href')).toContain('kakao');
  });

  it('REG-H-HEADER-ON-01 셸 ON 헤더는 오독공 브랜드와 승인 공개 진입만 연결한다', () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    render(<Header />);

    expect(screen.getByRole('link', { name: '오독공' })).toHaveAttribute(
      'href',
      '/'
    );
    expect(screen.queryByAltText(/로고/)).not.toBeInTheDocument();
    expect(screen.queryByAltText('BETA')).not.toBeInTheDocument();
    // 시안 3.1.9 home.html:311 GNB: 전자책이 열려 있으면 "책·프로그램"(/ebook), 아니면 "58일 프로그램"(/courses).
    expect(
      screen
        .getAllByRole('link', { name: /^(58일 프로그램|책·프로그램)$/ })
        .every((entry) =>
          ['/courses', '/ebook'].includes(entry.getAttribute('href') ?? '')
        )
    ).toBe(true);
    // 레벨 테스트 진입은 SHELL_CAPABILITIES.levelTest 가 켜졌을 때만 보인다(S6 완료 뒤 켜짐).
    const levelEntries = screen.queryAllByRole('link', {
      name: /레벨 테스트/,
    });
    if (SHELL_CAPABILITIES.levelTest) {
      expect(levelEntries.length).toBeGreaterThan(0);
      expect(
        levelEntries.every((entry) => entry.getAttribute('href') === '/level')
      ).toBe(true);
    } else {
      expect(levelEntries).toHaveLength(0);
    }
  });
});
