import { act } from 'react';
import { type Root, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OdokgongLogin } from './odokgong-login';

let query = '';
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('next/image', () => ({ default: () => null }));
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ login: vi.fn(), isLoggingIn: false }),
}));

describe('오독공 로그인: 화면이 준비되기(hydration) 전', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    query = 'email=1';
    container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(<OdokgongLogin />);
  });
  afterEach(() => {
    act(() => root?.unmount());
    root = null;
    container.remove();
    vi.unstubAllEnvs();
  });

  const submit = () => screen.getByTestId('login-submit-button');
  const toggle = () =>
    screen.getByRole('button', { name: '기존 이메일 회원 로그인' });
  const hydrate = () =>
    act(async () => {
      root = hydrateRoot(container, <OdokgongLogin />);
    });

  it('서버 HTML 의 로그인·펼침 단추는 눌리지 않는다(입력을 지우는 기본 제출이 없다)', () => {
    expect(submit()).toBeDisabled();
    expect(toggle()).toBeDisabled();
    expect(submit().closest('form')).toHaveAttribute('method', 'post');
  });

  it('준비 전에 넣은 값은 준비 뒤에도 남고 단추가 눌린다', async () => {
    const email = screen.getByTestId<HTMLInputElement>('login-email-input');
    const password = screen.getByTestId<HTMLInputElement>(
      'login-password-input'
    );
    email.value = 'someone@example.com';
    password.value = 'Password123!';

    await hydrate();

    expect(email.value).toBe('someone@example.com');
    expect(password.value).toBe('Password123!');
    expect(submit()).toBeEnabled();
    expect(toggle()).toBeEnabled();
    fireEvent.click(toggle());
    expect(screen.queryByTestId('login-email-input')).toBeNull();
  });
});
