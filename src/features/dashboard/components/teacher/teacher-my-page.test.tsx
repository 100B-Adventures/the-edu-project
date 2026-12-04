import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { TeacherMyPage } from './teacher-my-page';

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [
      { id: 1, name: '수업 A' },
      { id: 2, name: '수업 B' },
    ],
  }),
}));
vi.mock('@/features/study-rooms/hooks/use-invitation-query', () => ({
  useInvitationQuery: () => ({
    data: { enabled: true, token: 'tok-1' },
    isPending: false,
  }),
}));
vi.mock('@/features/study-rooms/hooks/use-toggle-invitation', () => ({
  useToggleInvitation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

describe('TeacherMyPage 시안 t.tmy', () => {
  test('T-TMY-1 내 수업 개수를 교무실 목록에서 보여준다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(screen.getByTestId('teacher-room-count')).toHaveTextContent(
      '내 수업2개'
    );
    expect(screen.getByText('김선생')).toBeVisible();
  });

  test('T-TMY-2 개발 설명·계약 문구가 화면에 나오지 않는다', () => {
    const { container } = render(<TeacherMyPage memberName="김선생" />);
    const text = container.textContent ?? '';
    for (const banned of ['서버가 확인', '계약', '필드', '숫자를 만들지', '/invite']) {
      expect(text).not.toContain(banned);
    }
  });

  test('T-TMY-3 코드 복사·링크로 보내기 버튼은 코드가 있을 때 눌린다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(screen.getByTestId('teacher-invite-code-copy')).toBeEnabled();
    expect(screen.getByTestId('teacher-invite-code-share')).toBeEnabled();
  });
});
