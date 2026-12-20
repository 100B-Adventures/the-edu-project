import { renderWithProviders as render } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppSidebar } from './app-sidebar';
import { AppTopBar } from './app-top-bar';
import { OdokLogo } from './odok-logo';

const path = vi.hoisted(() => ({ current: '/dashboard/student' }));

vi.mock('next/navigation', () => ({
  usePathname: () => path.current,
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

const footer = {
  key: 'mypage',
  label: '마이페이지',
  href: '/mypage',
  icon: 'my' as const,
  match: /^\/mypage/,
};

describe('공통 틀 시안 값 (시안 v3.1.13 _shell.css · _shell.js)', () => {
  it('SH-01 학생 사이드바: 로고와 부제가 한 줄(부제가 block 이 아님), 로고 블록 위 4 아래 24', () => {
    render(
      <AppSidebar
        role="ROLE_STUDENT"
        subtitle="58일 프로그램"
        items={[]}
        footer={footer}
      />
    );
    expect(screen.getByText('58일 프로그램').className).not.toContain('block');
    const block = screen.getByTestId('sidebar-logo-block');
    expect(block.className).toContain('pt-1');
    expect(block.className).toContain('pb-6');
  });

  it('SH-02 선생님 사이드바: 부제 \'선생님\'은 로고 옆 한 줄(시안 t.requests, QA C10), 로고 세 글자가 모두 주황', () => {
    render(
      <AppSidebar
        role="ROLE_TEACHER"
        subtitle="선생님"
        items={[]}
        footer={footer}
      />
    );
    expect(screen.getByText('선생님').className).not.toContain('block');
    expect(screen.getByTestId('sidebar-logo-block').className).toContain('pt-1');
    expect(screen.getByText('공').className).toContain('text-orange-9');
  });

  it('SH-03 사이드바 아래 마이페이지 위에 가름선이 없다(시안 .bot 에 border 없음)', () => {
    render(
      <AppSidebar
        role="ROLE_STUDENT"
        items={[]}
        footer={footer}
      />
    );
    const nav = screen.getByRole('navigation', { name: '내 정보' });
    expect(nav.className).not.toContain('border-t');
  });

  it('SH-04 학생 로고: 오독은 시안 --acc, 공은 먹색(어두운 deep 색이 아님)', () => {
    render(<OdokLogo />);
    expect(screen.getByText('오독').className).toContain('text-odok-acc');
    expect(screen.getByText('오독').className).not.toContain('deep');
    expect(screen.getByText('공').className).toContain('text-gray-12');
  });

  it('SH-05 제목 없는 화면(내 학습)의 위 막대는 bare: 바탕·선 없음, 따라붙지 않음', () => {
    path.current = '/dashboard/student';
    render(<AppTopBar role="ROLE_STUDENT" />);
    const bar = screen.getByTestId('odok-top-bar');
    expect(bar.getAttribute('data-bare')).toBe('true');
    expect(bar.className).toContain('bg-transparent');
    expect(bar.className).toContain('border-transparent');
    expect(bar.className).not.toContain('sticky');
  });

  it('SH-06 제목 있는 화면(내 노트 보기)의 위 막대는 흰 바탕·아래 선·sticky', () => {
    path.current = '/dashboard/student/unit-notes/3';
    render(<AppTopBar role="ROLE_STUDENT" />);
    const bar = screen.getByTestId('odok-top-bar');
    expect(bar.getAttribute('data-bare')).toBeNull();
    expect(bar.className).toContain('bg-gray-white');
    expect(bar.className).toContain('sticky');
  });
});
