import { savePendingInvite } from '@/features/invite/lib/pending-invite';
import { render, waitFor } from '@testing-library/react';
import {
  type MockInstance,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import LoginForm from './login-form';

let query = '';
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ login: vi.fn(), isLoggingIn: false }),
}));

const emailError = `error=${encodeURIComponent('이 계정은 이메일로 로그인해 주세요.')}`;

let replaced: MockInstance<History['replaceState']>;

beforeEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  replaced = vi.spyOn(window.history, 'replaceState');
});

describe('카카오를 눌렀다가 이메일 칸으로 온 회원', () => {
  it.each([
    ['teacher' as const, 'redirect', '/invite-return'],
    ['study-room' as const, 'redirect', '/invite-return?kind=class'],
  ])('%s 초대를 로그인 뒤 돌아갈 곳으로 싣는다', async (kind, key, value) => {
    savePendingInvite({ kind, token: 'tk-1' });
    query = emailError;
    render(<LoginForm embedded />);

    await waitFor(() => expect(replaced).toHaveBeenCalled());
    const url = new URL(String(replaced.mock.calls[0]![2]), 'http://app');
    expect(url.pathname).toBe('/login');
    expect(url.searchParams.get(key)).toBe(value);
    expect(url.searchParams.get('error')).not.toBeNull();
  });

  it.each([[''], [`${emailError}&redirect=%2Fcommunity`]])(
    '오류 없이 왔거나 돌아갈 곳이 이미 있으면 그대로 둔다(%s)',
    async (given) => {
      savePendingInvite({ kind: 'teacher', token: 'tk-1' });
      query = given;
      render(<LoginForm embedded />);

      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(replaced).not.toHaveBeenCalled();
    }
  );
});
