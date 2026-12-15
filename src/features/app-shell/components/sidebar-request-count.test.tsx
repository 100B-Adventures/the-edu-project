import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as rtlRender, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppSidebar } from './app-sidebar';

vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard/teacher' }));

const render = (ui: React.ReactElement) =>
  rtlRender(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
  );

const footer = {
  key: 'mypage',
  label: '마이페이지',
  href: '/mypage',
  icon: 'my' as const,
  match: /^\/mypage/,
};
const requests = {
  key: 'requests',
  label: '선생님 홈',
  href: '/dashboard/teacher/requests',
  icon: 'home' as const,
  match: /^\/dashboard\/teacher\/requests/,
};

describe('선생님 홈 메뉴 신청 건수 (시안 t-requests .cnt, R30)', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('T-SBC-1 처리할 1:1 신청이 3건이면 선생님 홈 옆에 3 이 보인다', async () => {
    vi.spyOn(backendExtras, 'teacherLessonRequests').mockResolvedValue(
      [1, 2, 3].map((id) => ({ id })) as never
    );
    render(
      <AppSidebar
        role="ROLE_TEACHER"
        items={[requests]}
        footer={footer}
      />
    );
    await waitFor(() =>
      expect(screen.getByTestId('sidebar-request-count')).toHaveTextContent('3')
    );
  });

  it('T-SBC-2 거절: 학생이거나 신청이 0건이면 숫자를 그리지 않고 서버도 부르지 않는다', async () => {
    const spy = vi
      .spyOn(backendExtras, 'teacherLessonRequests')
      .mockResolvedValue([]);
    render(
      <AppSidebar
        role="ROLE_STUDENT"
        items={[requests]}
        footer={footer}
      />
    );
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('sidebar-request-count')).toBeNull();
  });
});
