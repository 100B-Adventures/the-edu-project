import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import LoginForm from './login-form';

const useAuth = vi.hoisted(() =>
  vi.fn(() => ({ login: vi.fn(), isLoggingIn: false }))
);
vi.mock('@/features/auth/hooks/use-auth', () => ({ useAuth }));
vi.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams('token=invite%2Btoken%2F1&from=%2Fdashboard'),
}));
vi.mock('@/features/auth/components/social-login-button', () => ({
  default: () => null,
}));

describe('로그인 폼과 초대 token', () => {
  it('T-INV-14 주소의 초대 token 을 로그인에 넘긴다', () => {
    render(<LoginForm />);
    expect(useAuth).toHaveBeenLastCalledWith('/dashboard', 'invite+token/1');
  });
});
