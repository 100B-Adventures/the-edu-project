import RegisterPage from '@/app/(auth)/register/page';
import { afterEach, describe, expect, it, vi } from 'vitest';

const redirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  })
);
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/features/auth/components/register-funnel', () => ({
  RegisterFunnel: () => null,
}));

const open = (query: Record<string, string | string[] | undefined>) =>
  RegisterPage({ searchParams: Promise.resolve(query) });

describe('/register(D-192)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('셸 켜짐에서는 쿼리를 그대로 지닌 채 /login 으로 보낸다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');

    await expect(
      open({ token: 'a+b/1', redirect: '/level?testId=7', tag: ['x', 'y'] })
    ).rejects.toThrow(
      'redirect:/login?token=a%2Bb%2F1&redirect=%2Flevel%3FtestId%3D7&tag=x&tag=y'
    );
    await expect(open({})).rejects.toThrow(/^redirect:\/login$/);
  });

  it('셸 꺼짐에서는 가입 화면을 그대로 그린다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    redirect.mockClear();

    await expect(open({ token: 'abc' })).resolves.toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });
});
