import type { ReactNode } from 'react';

import ConnectionListPage from '@/app/(private)/dashboard/connections/page';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ role: 'ROLE_STUDENT' }));

vi.mock('@/store', () => ({
  useMemberStore: (selector: (state: unknown) => unknown) =>
    selector({ member: { role: mocks.role } }),
}));

vi.mock(
  '@/features/teacher-invite/components/student-teacher-invite-card',
  () => ({
    StudentTeacherInviteCard: () => <div>기존 교사 초대</div>,
  })
);

vi.mock('@/features/mypage/guardian-management', () => ({
  GuardianManagementPanel: () => <div>보호자 연결 관리</div>,
}));

vi.mock('@/layout', () => ({
  PageLayout: ({ children }: { children: ReactNode }) => (
    <main>{children}</main>
  ),
}));

describe('S13 connections canonical route', () => {
  it('T-GM-10 학생은 기존 교사 초대와 보호자 관리를 함께 mount한다', () => {
    mocks.role = 'ROLE_STUDENT';
    render(<ConnectionListPage />);

    expect(screen.getByText('기존 교사 초대')).toBeVisible();
    expect(screen.getByText('보호자 연결 관리')).toBeVisible();
  });

  it('T-GM-11 보호자는 학생 전용 교사 초대를 mount하지 않는다', () => {
    mocks.role = 'ROLE_PARENT';
    render(<ConnectionListPage />);

    expect(screen.queryByText('기존 교사 초대')).toBeNull();
    expect(screen.getByText('보호자 연결 관리')).toBeVisible();
  });
});
