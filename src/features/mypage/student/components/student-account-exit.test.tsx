import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StudentAccountExit } from './student-account-exit';

const logout = vi.fn();
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ logout, isLoggingOut: false }),
}));
vi.mock('@/features/settings/components/withdraw-dialog', () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <p>정말 디에듀를 떠나시나요?</p> : null,
}));

describe('StudentAccountExit (M27)', () => {
  it('M27-1 로그아웃을 누르면 기존 로그아웃 함수를 부른다', () => {
    render(<StudentAccountExit />);
    fireEvent.click(screen.getByTestId('student-logout'));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('M27-2 탈퇴를 누르면 바로 탈퇴하지 않고 확인 창부터 연다', () => {
    render(<StudentAccountExit />);
    expect(screen.queryByText('정말 디에듀를 떠나시나요?')).toBeNull();
    fireEvent.click(screen.getByTestId('student-withdraw'));
    expect(screen.getByText('정말 디에듀를 떠나시나요?')).toBeTruthy();
  });
});
