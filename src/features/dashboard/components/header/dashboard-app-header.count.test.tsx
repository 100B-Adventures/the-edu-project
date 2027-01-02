import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DashboardAppHeader } from './dashboard-app-header';

const room = (id: number, studentId: number) => ({
  id,
  name: `방${id}`,
  studentId,
  studentName: `학생${studentId}`,
  todoCount: 0,
});
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/teacher',
}));
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [room(1, 11), room(1, 12), room(1, 13), room(2, 14)],
    isPending: false,
    isError: false,
  }),
}));
vi.mock('@/features/dashboard/hooks/use-growth-query', () => ({
  useStudentGrowthQuery: () => ({}),
}));
vi.mock('@/features/dashboard/hooks/use-parent-dashboard-query', () => ({
  useParentDashboardReportQuery: () => ({}),
}));
vi.mock('@/features/dashboard/hooks/use-wrong-answer-query', () => ({
  useWrongAnswersQuery: () => ({}),
}));
vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({}),
}));
vi.mock('@/store', () => ({
  useMemberStore: (selector: (state: object) => unknown) =>
    selector({ member: { name: '김선생' } }),
}));

describe('선생님 머리 줄의 스터디룸 수', () => {
  it('학생 카드가 넷이어도 수업이 둘이면 2개다', () => {
    render(
      <DashboardAppHeader
        initialMemberName="김선생"
        role="ROLE_TEACHER"
      />
    );

    expect(screen.getByText(/스터디룸 2개 · 학생 4명/)).toBeInTheDocument();
  });
});
