import { renderWithProviders as render } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppTopBar } from './app-top-bar';

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/teacher/requests',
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

describe('R32c 제목이 있는 화면의 모바일 머리에는 오독공 로고를 그리지 않는다 (시안 _shell.js .tlogo)', () => {
  it('T-TBL-1 선생님 홈(제목 "선생님 홈")에는 로고 링크가 없고 제목이 보인다', () => {
    render(<AppTopBar role="ROLE_TEACHER" />);
    expect(screen.queryByLabelText('오독공')).toBeNull();
    expect(screen.getByRole('heading', { name: '선생님 홈' })).toBeVisible();
  });
});

it('상단 바는 사진 메뉴 배치가 보는 위 막대 표식을 단다', () => {
  render(<AppTopBar role="ROLE_TEACHER" />);
  expect(screen.getByTestId('odok-top-bar')).toHaveAttribute(
    'data-ink-top-bar'
  );
});
