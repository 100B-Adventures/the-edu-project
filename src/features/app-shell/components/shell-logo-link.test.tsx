import { renderWithProviders as render } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppSidebar } from './app-sidebar';
import { AppTopBar } from './app-top-bar';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/student',
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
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

describe('D-a 앱 셸 로고는 홈으로 간다', () => {
  it('상단 바(모바일 머리) 로고 href === "/"', () => {
    render(<AppTopBar role="ROLE_STUDENT" />);
    expect(
      screen.getByLabelText('오독공').closest('a')?.getAttribute('href')
    ).toBe('/');
  });

  it('사이드바 로고 href === "/"', () => {
    render(
      <AppSidebar
        role="ROLE_STUDENT"
        items={[]}
        footer={{
          key: 'mypage',
          label: '마이페이지',
          href: '/mypage',
          icon: 'my',
          match: /^\/mypage/,
        }}
      />
    );
    expect(
      screen.getByLabelText('오독공').closest('a')?.getAttribute('href')
    ).toBe('/');
  });
});

describe('D-a2 로고 링크의 접근성 이름은 시안과 같은 "오독공 홈으로"다', () => {
  it('상단 바 로고 링크', () => {
    render(<AppTopBar role="ROLE_STUDENT" />);
    expect(screen.getByRole('link', { name: '오독공 홈으로' })).toHaveAttribute(
      'href',
      '/'
    );
  });

  it('사이드바 로고 링크', () => {
    render(
      <AppSidebar
        role="ROLE_STUDENT"
        items={[]}
        footer={{
          key: 'mypage',
          label: '마이페이지',
          href: '/mypage',
          icon: 'my',
          match: /^\/mypage/,
        }}
      />
    );
    expect(screen.getByRole('link', { name: '오독공 홈으로' })).toHaveAttribute(
      'href',
      '/'
    );
  });
});

describe('DD-02 사이드바 로고 아래 역할별 부제', () => {
  it('부제가 로고 아래에 보인다', () => {
    render(
      <AppSidebar
        role="ROLE_STUDENT"
        subtitle="58일 프로그램"
        items={[]}
        footer={{
          key: 'mypage',
          label: '마이페이지',
          href: '/mypage',
          icon: 'my',
          match: /^\/mypage/,
        }}
      />
    );
    expect(screen.getByText('58일 프로그램')).toBeVisible();
  });
});
