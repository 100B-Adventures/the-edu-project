import LoginPage from '@/app/(login)/login/page';
import { RoleRedirect } from '@/app/(private)/components/role-redirect';
import DashboardPage from '@/app/(private)/dashboard/page';
import { useLogin } from '@/features/auth/hooks/use-auth';
import { resolveSessionLoginDestination } from '@/features/auth/lib/redirect';
import { InviteLetter } from '@/features/invite/components/invite-letter';
import { useAcceptInvitation } from '@/features/invite/hooks';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 초대 링크 첫 연결: token 이 로그인·대시보드를 지나 수락까지 살아남는지 본다.
const mocks = vi.hoisted(() => ({
  session: { status: 'anonymous' } as { status: string; role?: string },
  member: null as { role: string } | null,
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
  push: vi.fn(),
  replace: vi.fn(),
  accept: vi.fn(),
  login: vi.fn(async () => ({})),
  search: '',
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
  isMvpHSliceEnabled: () => true,
}));
vi.mock('@/shared/lib/server', () => ({
  fetchMemberRole: async () => mocks.session,
}));
vi.mock('@/shared/lib/authed-home', () => ({
  getAuthedHomePath: async () =>
    mocks.session.status === 'authenticated' ? '/dashboard/student' : null,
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
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: mocks.member, refresh: vi.fn() }),
}));
vi.mock('@/shared/api', async (original) => {
  const actual = await original<typeof import('@/shared/api')>();
  return {
    ...actual,
    api: { ...actual.api, bff: { client: { post: mocks.login } } },
  };
});
vi.mock('@/entities/member', async (original) => ({
  ...(await original<typeof import('@/entities/member')>()),
  getCurrentMemberOptions: () => ({
    queryKey: ['member'],
    queryFn: async () => mocks.member,
  }),
}));
vi.mock('@/entities/study-room', () => ({
  studyRoomRepository: { student: { acceptInvitation: mocks.accept } },
}));

const TOKEN = 'invite+token/1';
const ENCODED = encodeURIComponent(TOKEN);

const outcome = async (run: () => Promise<unknown>) => {
  try {
    await run();
    return 'RENDER';
  } catch (error) {
    return (error as Error).message;
  }
};
const dashboard = (query: Record<string, string>) =>
  outcome(() => DashboardPage({ searchParams: Promise.resolve(query) }));
const loginPage = (query: Record<string, string>) =>
  outcome(() => LoginPage({ searchParams: Promise.resolve(query) }));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  mocks.session = { status: 'anonymous' };
  mocks.member = null;
  mocks.search = '';
  mocks.redirect.mockClear();
  mocks.push.mockClear();
  mocks.replace.mockClear();
  mocks.accept.mockReset();
});

describe('/dashboard?token= 이 token 을 버리지 않는다', () => {
  beforeEach(() => {
    mocks.session = { status: 'authenticated', role: 'ROLE_STUDENT' };
  });

  it('T-INV-1 학생은 token 을 지닌 채 학생 화면으로 간다', async () => {
    expect(await dashboard({ token: TOKEN })).toBe(
      `REDIRECT:/dashboard/student?token=${ENCODED}`
    );
  });

  it('T-INV-2 카카오 콜백의 from 이 함께 와도 token 이 앞선다', async () => {
    expect(await dashboard({ token: TOKEN, from: '%2Fdashboard' })).toBe(
      `REDIRECT:/dashboard/student?token=${ENCODED}`
    );
  });

  it.each(['ROLE_TEACHER', 'ROLE_PARENT'])(
    'T-INV-3 거절: %s 는 참여할 수 없다는 화면을 본다',
    async (role) => {
      mocks.session = { status: 'authenticated', role };
      expect(await dashboard({ token: TOKEN })).toBe(
        'REDIRECT:/invite/error?reason=ROLE_NOT_MATCH'
      );
    }
  );

  it('T-INV-12 관리자는 token 을 들고 와도 빈 화면이 아니라 관리자 홈으로 간다', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_ADMIN' };
    expect(await dashboard({ token: TOKEN })).toBe('REDIRECT:/admin');
  });

  it('T-INV-4 거절: token 이 있어도 바깥 주소 from 으로는 가지 않는다', async () => {
    expect(await dashboard({ token: TOKEN, from: '//evil.com' })).toBe(
      `REDIRECT:/dashboard/student?token=${ENCODED}`
    );
    expect(await dashboard({ from: '//evil.com' })).toBe(
      'REDIRECT:/dashboard/student'
    );
  });
});

describe('로그인 길이 token 을 지킨다', () => {
  it('T-INV-5 이메일 로그인 성공은 수락 주소로 간다', async () => {
    mocks.member = { role: 'ROLE_STUDENT' };
    const { result } = renderHook(() => useLogin(null, TOKEN), { wrapper });
    result.current.mutate({ email: 'a@b.co', password: 'x' });
    await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
    expect(mocks.replace).toHaveBeenCalledWith(`/dashboard?token=${ENCODED}`);
  });

  it('T-INV-6 이미 로그인한 채 /login?token= 을 열면 수락 주소로 간다', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_STUDENT' };
    expect(await loginPage({ token: TOKEN, from: '/dashboard' })).toBe(
      `REDIRECT:/dashboard?token=${ENCODED}`
    );
  });

  it('T-INV-7 프로필 미완성 회원도 token 을 지닌 채 select-role 로 넘어간다', async () => {
    mocks.session = { status: 'authenticated', role: 'ROLE_MEMBER' };
    expect(await loginPage({ token: TOKEN })).toBe(
      `REDIRECT:/dashboard?token=${ENCODED}`
    );
    expect(
      resolveSessionLoginDestination({ role: 'ROLE_MEMBER', token: TOKEN })
    ).toBe(`/dashboard?token=${ENCODED}`);
    // 그 주소의 비공개 레이아웃이 보내는 곳
    mocks.search = `token=${ENCODED}`;
    render(<RoleRedirect />);
    expect(mocks.replace).toHaveBeenCalledWith(`/select-role?token=${ENCODED}`);
  });
});

describe('수락은 한 번만 보내고 결과 화면은 history 를 갈아 끼운다', () => {
  it('T-INV-8 같은 token 을 연달아 넘겨도 요청은 한 번이고 성공 화면만 뜬다', async () => {
    mocks.accept.mockResolvedValue({ studyRoomResponse: { id: 7 } });
    const first = renderHook(() => useAcceptInvitation());
    const second = renderHook(() => useAcceptInvitation());
    await Promise.all([
      first.result.current.acceptInvitation(TOKEN),
      second.result.current.acceptInvitation(TOKEN),
    ]);
    expect(mocks.accept).toHaveBeenCalledTimes(1);
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.replace.mock.calls.map(([to]) => to)).toEqual([
      '/invite/success?studyRoomId=7',
      '/invite/success?studyRoomId=7',
    ]);
  });

  it('T-INV-9 거절: 만료된 token 은 만료 화면이고, 끝난 요청은 다시 보낼 수 있다', async () => {
    mocks.accept.mockRejectedValue({
      isAxiosError: true,
      response: { data: { code: 'INVITATION_EXPIRED' } },
    });
    const { result } = renderHook(() => useAcceptInvitation());
    await result.current.acceptInvitation(TOKEN);
    await result.current.acceptInvitation(TOKEN);
    expect(mocks.accept).toHaveBeenCalledTimes(2);
    expect(mocks.replace).toHaveBeenLastCalledWith(
      '/invite/error?reason=EXPIRED_LINK'
    );
  });
});

describe('휴대폰의 참여하기 단추 줄은 하단 탭 위에 놓인다', () => {
  const letter = () =>
    render(
      <InviteLetter
        data={{
          studyRoomName: '방',
          teacherName: '선생',
          message: '초대\n합니다',
        }}
        isLoading={false}
        token={TOKEN}
        onOpenExitModal={() => {}}
        onOpenLoginModal={() => {}}
      />,
      { wrapper }
    );
  const ABOVE_TAB =
    'bottom-[calc(var(--spacing-odok-tabbar-height)+env(safe-area-inset-bottom))]';

  it.each(['ROLE_STUDENT', 'ROLE_TEACHER', 'ROLE_PARENT'])(
    'T-INV-10 %s 로 로그인하면 탭 높이만큼 올린다',
    (role) => {
      mocks.member = { role };
      letter();
      const bar = screen.getByTestId('invite-mobile-actions');
      expect(bar.className).toContain(ABOVE_TAB);
      expect(bar.className).not.toContain('bottom-0');
    }
  );

  it('T-INV-13 프로필 미완성 회원의 참여하기는 token 을 지닌 채 프로필 만들기로 간다', () => {
    mocks.member = { role: 'ROLE_MEMBER' };
    letter();
    fireEvent.click(screen.getAllByRole('button', { name: '참여하기' })[0]!);
    expect(mocks.push).toHaveBeenCalledWith(`/select-role?token=${ENCODED}`);
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it('T-INV-11 비로그인(탭 없음)은 화면 맨 아래에 둔다', () => {
    letter();
    expect(screen.getByTestId('invite-mobile-actions').className).toContain(
      'bottom-0'
    );
  });
});
