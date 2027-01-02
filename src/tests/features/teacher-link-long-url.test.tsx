import { InviteLink } from '@/features/teacher-invite/components/teacher-link-parts';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const inviteUrl = `https://www.odokgong.example/invite/${'A'.repeat(43)}`;

vi.mock('@/features/teacher-invite/hooks/use-teacher-invite-link', () => ({
  useTeacherInviteLink: () => ({
    invite: { inviteUrl },
    expired: false,
    issue: { isSuccess: false, isPending: false, isError: false },
    revoke: { isPending: false, isError: false },
  }),
}));

describe('긴 초대 링크', () => {
  // jsdom 은 배치를 못 재므로 칸 폭을 정하는 클래스만 지킨다. 실제 폭은 브라우저 측정으로 본다.
  it('긴 주소가 카드 폭을 밀지 못하게 한 칸 폭을 카드에 맞춘다', () => {
    render(<InviteLink surface="my_page" />);
    const url = screen.getByTestId('teacher-invite-url');
    expect(url).toHaveTextContent(inviteUrl);
    expect(url).toHaveClass('truncate');
    expect(url.closest('div.grid')).toHaveClass('grid-cols-1');
  });
});
