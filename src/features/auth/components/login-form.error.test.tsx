import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';

import LoginForm from './login-form';

const answer = vi.hoisted(() => ({ error: null as unknown }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({
    login: (_: unknown, options: { onError: (error: unknown) => void }) =>
      options.onError(answer.error),
    isLoggingIn: false,
  }),
}));

const failure = (status: number) =>
  new AxiosError('x', 'ERR', undefined, {}, {
    status,
    data: { message: '아이디 또는 비밀번호가 일치하지 않습니다.' },
  } as never);

const submit = async () => {
  render(<LoginForm embedded />);
  await userEvent.type(screen.getByTestId('login-email-input'), 'a@b.co');
  await userEvent.type(
    screen.getByTestId('login-password-input'),
    'Abcd1234!@'
  );
  await userEvent.click(screen.getByTestId('login-submit-button'));
};

describe('로그인 오류(시안 pub.login)', () => {
  it('D9 비밀번호가 틀리면 느낌표와 함께 알리고 비밀번호 칸만 비워 초점을 둔다', async () => {
    answer.error = failure(401);
    await submit();

    const text = await screen.findByText(
      '아이디 또는 비밀번호가 일치하지 않습니다.'
    );
    expect(text.closest('p')?.querySelector('svg')).not.toBeNull();
    const password = screen.getByTestId('login-password-input');
    expect(password).toHaveValue('');
    await waitFor(() => expect(password).toHaveFocus());
    // 초점이 글을 읽어 주므로 알림(role=alert)으로 한 번 더 읽지 않는다.
    expect(password).toHaveAccessibleDescription(
      '아이디 또는 비밀번호가 일치하지 않습니다.'
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('login-email-input')).toHaveValue('a@b.co');
  });

  it('D9 서버가 멈춘 실패는 넣은 비밀번호를 남긴다', async () => {
    answer.error = failure(500);
    await submit();

    await screen.findByRole('alert');
    expect(screen.getByTestId('login-password-input')).toHaveValue(
      'Abcd1234!@'
    );
  });

  it('D9 429 는 넣은 비밀번호를 남기고 알린다', async () => {
    answer.error = failure(429);
    await submit();

    await screen.findByRole('alert');
    expect(screen.getByTestId('login-password-input')).toHaveValue(
      'Abcd1234!@'
    );
    expect(screen.getByTestId('login-submit-button')).toBeEnabled();
  });
});
