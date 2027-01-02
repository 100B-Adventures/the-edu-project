import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StudentMyPage } from './student-my-page';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get }, public: {}, bff: { client: {} } },
  withSessionRefresh: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/mypage/common/hooks/student/use-basic-info', () => ({
  useStudentBasicInfo: () => ({ isLoading: true }),
  useUpdateStudentBasicInfo: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/features/settings/hooks/use-notification', () => ({
  useNotificationSettings: () => ({ data: [] }),
  useUpdateNotificationSetting: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/features/mypage/account-finance', () => ({
  CourseOrderReceiptPanel: () => null,
}));
vi.mock('./student-account-exit', () => ({ StudentAccountExit: () => null }));
vi.mock('./student-guardian-connection', () => ({
  StudentGuardianConnection: () => null,
}));
vi.mock('./student-owned-products', () => ({
  StudentOwnedProducts: () => null,
}));
vi.mock('./student-point-balance', () => ({ StudentPointBalance: () => null }));
vi.mock('./student-school-grade-row', () => ({
  StudentSchoolGradeRow: () => null,
  formatStudentGrade: () => '',
}));
vi.mock('./student-teacher-link-section', () => ({
  StudentTeacherLinkSection: () => null,
}));
vi.mock('@/layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

describe('학생 마이페이지의 카카오톡 줄', () => {
  it('C29 알림 칸에 학생용 카카오톡 줄이 붙어 있고 동의를 조회한다', async () => {
    mocks.get.mockResolvedValue({
      data: {
        consented: false,
        phoneNumber: null,
        consentedAt: null,
        noticeVersion: null,
        sendingAvailable: false,
      },
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StudentMyPage />
      </QueryClientProvider>
    );
    const card = within(screen.getByTestId('student-notification-settings'));
    expect(
      await card.findByRole('button', { name: '번호 넣기' })
    ).toBeVisible();
    expect(card.getByText('카카오톡 알림')).toBeVisible();
    expect(mocks.get).toHaveBeenCalledWith('/common/alimtalk-consent');
  });
});
