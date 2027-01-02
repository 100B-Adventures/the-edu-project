import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OdokgongLogin } from './odokgong-login';

let query = '';
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={String(props.alt ?? '')}
      src={String(props.src)}
    />
  ),
}));
const login = vi.hoisted(() => vi.fn());
const useAuth = vi.hoisted(() => vi.fn());
vi.mock('@/features/auth/hooks/use-auth', () => ({ useAuth }));

const toggle = () =>
  screen.getByRole('button', { name: '기존 이메일 회원 로그인' });
const emailInput = () => screen.queryByTestId('login-email-input');
const kakaoState = () =>
  new URL(
    screen
      .getByRole('link', { name: '카카오로 시작하기' })
      .getAttribute('href') as string
  ).searchParams.get('state');

describe('오독공 로그인 화면(D-192)', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
    query = '';
    login.mockReset();
    useAuth.mockReset();
    useAuth.mockReturnValue({ login, isLoggingIn: false });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('첫 화면은 카카오만 보이고 이메일 칸과 가입 링크가 없다', () => {
    render(<OdokgongLogin />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '시작해 볼까요?'
    );
    expect(
      screen.getByRole('link', { name: '카카오로 시작하기' })
    ).toBeTruthy();
    expect(emailInput()).toBeNull();
    expect(screen.queryByText('이메일로 로그인')).toBeNull();
    expect(screen.queryByText('선생님 가입')).toBeNull();
    expect(screen.queryByRole('link', { name: '회원가입' })).toBeNull();
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(toggle().className).toContain('min-h-touch-min');
  });

  it('단추를 누르면 이메일 칸이 열리고 다시 누르면 접힌다', () => {
    render(<OdokgongLogin />);

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(emailInput()).toBeTruthy();
    expect(screen.queryByRole('link', { name: '회원가입' })).toBeNull();

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(emailInput()).toBeNull();
  });

  it.each([
    ['email=1'],
    [new URLSearchParams({ error: '이 계정은 이메일로 로그인해 주세요.' })],
  ])('%s 로 오면 처음부터 열려 있다', (value) => {
    query = String(value);
    render(<OdokgongLogin />);

    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(emailInput()).toBeTruthy();
  });

  it('열고 닫아도 초대 token 과 복귀 경로를 지닌다', () => {
    query = 'token=abc&redirect=%2Flevel%3FtestId%3D7';
    render(<OdokgongLogin />);
    const before = kakaoState();

    fireEvent.click(toggle());
    expect(useAuth).toHaveBeenLastCalledWith('/level?testId=7', 'abc');
    fireEvent.click(toggle());

    // 수업 초대 token 은 카카오 주소에 싣지 않고(이 탭에 적는다) 초대로 돌아오는 길만 싣는다.
    expect(before).toBe('from:%2Finvite-return%3Fkind%3Dclass');
    expect(kakaoState()).toBe(before);
  });

  it('로그인에 실패해도 칸이 열린 채 오류를 보여준다', async () => {
    login.mockImplementation((_data, options) =>
      options.onError(new Error('fail'))
    );
    render(<OdokgongLogin />);
    fireEvent.click(toggle());
    fireEvent.input(screen.getByTestId('login-email-input'), {
      target: { value: 'someone@example.com' },
    });
    fireEvent.input(screen.getByTestId('login-password-input'), {
      target: { value: 'Password123!' },
    });
    await waitFor(() =>
      expect(screen.getByTestId('login-submit-button')).toBeEnabled()
    );
    fireEvent.click(screen.getByTestId('login-submit-button'));

    expect(
      await screen.findByText(
        '로그인에 실패하였습니다. 잠시 후 다시 시도해주세요.'
      )
    ).toBeTruthy();
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
  });
});
