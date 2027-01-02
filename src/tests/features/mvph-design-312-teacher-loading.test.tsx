import DashboardTeacher from '@/features/dashboard/components/teacher';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: undefined,
    isPending: true,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/dashboard/hooks/use-change-study-room-status', () => ({
  useChangeStudyRoomStatus: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock(
  '@/features/study-rooms/components/student-invitation/use-student-invite',
  () => ({
    useStudentInvite: () => ({ openInvite: vi.fn(), inviteDialog: null }),
  })
);
vi.mock(
  '@/features/study-rooms/components/student-invitation/invite-param-opener',
  () => ({ InviteParamOpener: () => null })
);

describe('학생 현황 불러오는 중', () => {
  it('D7 글 상자가 아니라 여러 칸 뼈대를 보인다', () => {
    render(<DashboardTeacher initialMemberName="한지원" />);
    const skeleton = screen.getByRole('status', { name: '불러오는 중' });
    expect(skeleton.querySelectorAll('.animate-pulse').length).toBeGreaterThan(
      4
    );
  });
});
