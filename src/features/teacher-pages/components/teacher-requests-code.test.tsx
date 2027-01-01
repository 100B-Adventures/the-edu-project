import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TeacherRequestsPage } from './teacher-requests-page';

const invitation = vi.hoisted(() => ({ token: '' }));
const toasts = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toasts,
}));

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [{ id: 7, name: '1:1 방' }],
  }),
}));
vi.mock('@/features/study-rooms/hooks/use-invitation-query', () => ({
  useInvitationQuery: () => ({
    data: { enabled: true, token: invitation.token },
    isPending: false,
  }),
}));
vi.mock('@/features/study-rooms/hooks/use-toggle-invitation', () => ({
  useToggleInvitation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/mvp-h-slice3/api/backend-extras', () => ({
  backendExtras: {
    teacherLessonRequests: vi.fn().mockResolvedValue([]),
    answerLessonRequest: vi.fn(),
    teacherWeekSummary: vi.fn().mockResolvedValue(null),
  },
}));

describe('선생님 홈 빈 상태의 초대 코드 (t.requests)', () => {
  beforeEach(() => {
    invitation.token = '';
  });

  it('T-TR-CODE-1 6자 코드는 문장에 그대로 적는다', () => {
    invitation.token = '4K9Q2X';
    renderWithProviders(<TeacherRequestsPage />);
    const text = screen.getByText(/초대 링크나 코드 4K9Q2X 를/);
    expect(text).toBeVisible();
    expect(text).toHaveAttribute('data-clarity-mask', 'true');
  });

  it('T-TR-CODE-2 긴 토큰은 문장에서 빼고 링크 복사만 안내한다', () => {
    invitation.token = 'f3b200ee-97da-4558-82fa-e65fd3c9b9c6';
    renderWithProviders(<TeacherRequestsPage />);
    expect(
      screen.getByText(
        '수업하는 학생에게 초대 링크를 보내면 신청 없이 바로 들어와요'
      )
    ).toBeVisible();
    expect(screen.queryByText(/f3b200ee/)).toBeNull();
    expect(
      screen.getByRole('button', { name: '초대 링크 복사' })
    ).toBeEnabled();
  });

  it('T-TR-CODE-3 복사에 실패해 링크를 적는 알림은 녹화에서 가린다', async () => {
    invitation.token = 'f3b200ee-97da-4558-82fa-e65fd3c9b9c6';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    renderWithProviders(<TeacherRequestsPage />);
    fireEvent.click(screen.getByRole('button', { name: '초대 링크 복사' }));
    await waitFor(() =>
      expect(toasts).toHaveBeenCalledWith(
        expect.stringContaining('/invite?token=f3b200ee'),
        { sensitive: true }
      )
    );
  });
});
