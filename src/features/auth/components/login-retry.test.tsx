import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import LoginForm from './login-form';

const login = vi.hoisted(() =>
  vi.fn(
    (_data: unknown, options: { onError: (error: Error) => void }) =>
      void options.onError(new Error('fail'))
  )
);
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ login, isLoggingIn: false }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

describe('로그인 실패 뒤 다시 누르기', () => {
  it('서버 오류 안내를 보인 채로 같은 값으로 바로 다시 누를 수 있다', async () => {
    render(<LoginForm embedded />);
    const submit = screen.getByTestId('login-submit-button');
    fireEvent.input(screen.getByTestId('login-email-input'), {
      target: { value: 'someone@example.com' },
    });
    fireEvent.input(screen.getByTestId('login-password-input'), {
      target: { value: 'Password123!' },
    });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    const message = '로그인에 실패하였습니다. 잠시 후 다시 시도해주세요.';
    expect(await screen.findByText(message)).toBeInTheDocument();

    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    await waitFor(() => expect(login).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('형식이 틀린 값은 계속 눌리지 않는다', async () => {
    render(<LoginForm embedded />);
    fireEvent.input(screen.getByTestId('login-password-input'), {
      target: { value: '123' },
    });

    await waitFor(() =>
      expect(screen.getByTestId('login-submit-button')).toBeDisabled()
    );
  });
});
