import AuthLayout from '@/app/(auth)/layout';
import LoginPage from '@/app/(login)/login/page';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  shell: true,
  session: { status: 'anonymous' } as {
    status: string;
    role?: string;
  },
  home: null as string | null,
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => mocks.shell,
}));
vi.mock('@/shared/lib/server', () => ({
  fetchMemberRole: async () => mocks.session,
}));
vi.mock('@/shared/lib/authed-home', () => ({
  getAuthedHomePath: async () => mocks.home,
}));
vi.mock('@/features/auth/components/login-form', () => ({
  default: () => null,
}));
vi.mock('@/features/auth/components/odokgong-login', () => ({
  OdokgongLogin: () => null,
}));
vi.mock('@/shared/components/analytics', () => ({
  PageViewTracker: () => null,
}));
vi.mock('@/shared/components/auth/banner', () => ({ default: () => null }));

const run = async (query: Record<string, string | undefined>) => {
  try {
    await LoginPage({ searchParams: Promise.resolve(query) });
    return 'RENDER';
  } catch (error) {
    return (error as Error).message;
  }
};

describe('C8 로그인 화면을 (login) 으로 옮긴 뒤에도 안 깨지는 것', () => {
  beforeEach(() => {
    mocks.shell = true;
    mocks.session = { status: 'anonymous' };
    mocks.home = null;
    mocks.redirect.mockClear();
  });

  it('C8-2 로그인 안 한 사람은 로그인 화면을 그대로 본다(redirect 없음)', async () => {
    expect(await run({ from: '/community' })).toBe('RENDER');
  });

  it('C8-3 로그인한 사람이 from 을 달고 오면 그 앱 경로로 간다(레이아웃이 버리지 않는다)', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_STUDENT' };
    mocks.home = '/dashboard/student';
    expect(await run({ from: '/community/notes/3' })).toBe(
      'REDIRECT:/community/notes/3'
    );
  });

  it.each([
    ['//evil.com'],
    ['https://evil.com/x'],
    ['/\\evil.com'],
    ['javascript:alert(1)'],
  ])('C8-4 외부 주소·위험 값 %s 는 막고 홈으로 보낸다', async (bad) => {
    mocks.session = { status: 'authenticated', role: 'ROLE_STUDENT' };
    mocks.home = '/dashboard/student';
    expect(await run({ from: bad, redirect: bad, returnUrl: bad })).toBe(
      'REDIRECT:/dashboard/student'
    );
  });

  it('C8-5 로그인 화면으로 되돌리는 from 은 무시한다(무한 이동 방지)', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_TEACHER' };
    mocks.home = '/dashboard/teacher';
    expect(await run({ from: '/login?from=/community' })).toBe(
      'REDIRECT:/dashboard/teacher'
    );
  });

  it('C8-6 역할을 아직 안 고른 회원(ROLE_MEMBER)은 역할 선택으로 간다', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_MEMBER' };
    expect(await run({ from: '/community' })).toBe(
      'REDIRECT:/select-role?redirect=%2Fcommunity'
    );
    expect(await run({})).toBe('REDIRECT:/select-role');
  });

  it('C13 프로필을 안 만든 회원은 안전한 from 을 들고 프로필 화면으로 간다', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_MEMBER' };
    expect(await run({ from: '/invite-return' })).toBe(
      'REDIRECT:/select-role?redirect=%2Finvite-return'
    );
    expect(await run({ from: '//evil.com' })).toBe('REDIRECT:/select-role');
  });

  it('C8-7 셸이 꺼진 환경은 예전처럼 역할별 대시보드로 간다', async () => {
    mocks.shell = false;
    mocks.session = { status: 'authenticated', role: 'ROLE_STUDENT' };
    expect(await run({ from: '/community' })).toBe('REDIRECT:/learning');
  });

  it('C8-8 (auth) 에 남은 화면(회원가입)은 여전히 로그인한 사람을 대시보드로 보낸다', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_STUDENT' };
    let result = '';
    try {
      await AuthLayout({ children: null });
    } catch (error) {
      result = (error as Error).message;
    }
    expect(result).toMatch(/^REDIRECT:\/dashboard\/student/);
    mocks.session = { status: 'authenticated', role: 'ROLE_MEMBER' };
    try {
      await AuthLayout({ children: null });
    } catch (error) {
      result = (error as Error).message;
    }
    expect(result).toBe('REDIRECT:/select-role');
  });
});
