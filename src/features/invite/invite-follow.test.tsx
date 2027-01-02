import LoginPage from '@/app/(login)/login/page';
import DashboardPage from '@/app/(private)/dashboard/page';
import InvitePage from '@/app/(public)/invite/page';
import SuccessPage from '@/app/(public)/invite/success/page';
import { useResumePendingInvite } from '@/features/auth/hooks/use-resume-pending-invite';
import { InviteReturn } from '@/features/invite/components/invite-return';
import {
  useAcceptInvitation,
  useInviteTokenHandler,
} from '@/features/invite/hooks';
import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { AuthError } from '@/shared/lib/error';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 수업 초대 후속(리뷰 지적 1~11): 세션 만료, 눌러야만 참여, 잃은 초대, 결과 화면의 초점.
const mocks = vi.hoisted(() => ({
  search: '',
  session: {
    status: 'authenticated',
    member: null as { id: number; role: string; name: string } | null,
    refresh: vi.fn(),
  },
  server: { status: 'anonymous' } as { status: string; role?: string },
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
  replace: vi.fn(),
  push: vi.fn(),
  open: vi.fn(),
  info: vi.fn(),
  accept: vi.fn(),
  rooms: [] as { id: number; name: string }[],
}));
vi.mock('@/features/study-rooms/hooks', () => ({
  useStudentStudyRoomsQuery: () => ({ data: mocks.rooms, isLoading: false }),
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => mocks.session,
}));
vi.mock('@/entities/study-room', () => ({
  studyRoomRepository: {
    getInvitationInfo: mocks.info,
    student: { acceptInvitation: mocks.accept },
  },
}));
vi.mock('@/features/invite/lib/open-token-page', () => ({
  openTokenPage: mocks.open,
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHSliceEnabled: () => true,
  isMvpHShellEnabled: () => true,
}));
vi.mock('@/shared/lib/server', () => ({
  fetchMemberRole: async () => mocks.server,
}));
vi.mock('@/shared/lib/authed-home', () => ({
  getAuthedHomePath: async () =>
    mocks.server.status === 'authenticated' ? '/dashboard/student' : null,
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

const STUDENT = { id: 11, role: 'ROLE_STUDENT', name: '한서연' };
const CLASS_RETURN = encodeURIComponent('/invite-return?kind=class');
const coded = (code: string | undefined, status: number) => ({
  isAxiosError: true,
  response: { status, data: { code } },
});
const open = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <InvitePage />
    </QueryClientProvider>
  );
  const view = render(tree());
  return { ...view, again: () => view.rerender(tree()) };
};
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);
const joinButton = () => screen.findByRole('button', { name: '참여하기' });
const pressJoin = async () => {
  const button = await joinButton();
  await act(async () => {
    fireEvent.click(button);
  });
};
const outcome = async (run: () => unknown) => {
  try {
    await run();
    return 'RENDER';
  } catch (error) {
    return (error as Error).message;
  }
};

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.clearAllMocks();
  mocks.search = 'token=room-1';
  mocks.rooms = [];
  mocks.server = { status: 'anonymous' };
  mocks.session.status = 'authenticated';
  mocks.session.member = STUDENT;
  mocks.info.mockResolvedValue({
    studyRoomName: '고2 대수 화목반',
    teacherName: '김도윤',
    message: '',
  });
  mocks.accept.mockResolvedValue({
    studyRoomResponse: { id: 7, teacherName: '김도윤' },
  });
});

describe('1 로그인이 풀린 뒤의 참여하기', () => {
  it.each([
    ['갱신 거절(AuthError)', new AuthError('SESSION_EXPIRED')],
    ['401', coded(undefined, 401)],
  ])(
    'FUP-01 %s: 회원 정보를 다시 읽고 로그인 창을 열며 초대를 적어 둔다',
    async (_name, error) => {
      mocks.accept.mockRejectedValue(error);
      mocks.session.refresh.mockImplementation(async () => {
        mocks.session.status = 'unauthenticated';
        mocks.session.member = null;
        return null;
      });
      const view = open();
      await pressJoin();
      view.again();

      expect(mocks.session.refresh).toHaveBeenCalled();
      expect(
        await screen.findByRole('dialog', { name: '카카오로 이어서 참여해요' })
      ).toBeInTheDocument();
      expect(
        screen.queryByText('참여하지 못했어요. 다시 눌러 주세요')
      ).toBeNull();
      expect(readPendingInvite()).toEqual({
        kind: 'study-room',
        token: 'room-1',
      });
    }
  );

  it('FUP-01 /login?returnUrl=/invite 는 토큰 없이 초대로 돌아오는 로그인으로 바꾼다', async () => {
    const page = (query: Record<string, string>) =>
      outcome(() => LoginPage({ searchParams: Promise.resolve(query) }));
    expect(await page({ returnUrl: '/invite' })).toBe(
      `REDIRECT:/login?redirect=${CLASS_RETURN}`
    );
    mocks.server = { status: 'authenticated', role: 'ROLE_STUDENT' };
    expect(await page({ returnUrl: '/invite' })).toBe(
      'REDIRECT:/invite-return?kind=class'
    );
  });
});

describe('2 누르지 않은 참여는 없다', () => {
  beforeEach(() => {
    mocks.server = { status: 'authenticated', role: 'ROLE_STUDENT' };
  });

  it('FUP-02 /dashboard/student?token= 은 참여를 부르지 않고 초대장을 연다', async () => {
    renderHook(() => useInviteTokenHandler());

    await waitFor(() =>
      expect(mocks.open).toHaveBeenCalledWith('/invite?token=room-1')
    );
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it.each(['ROLE_STUDENT', 'ROLE_TEACHER', 'ROLE_PARENT', 'ROLE_ADMIN'])(
    'FUP-02 /dashboard?token= 과 /login?token= 은 %s 도 초대장으로 간다',
    async (role) => {
      mocks.server = { status: 'authenticated', role };
      const query = { token: 'room+1', from: '%2Fdashboard' };
      expect(
        await outcome(() =>
          DashboardPage({ searchParams: Promise.resolve(query) })
        )
      ).toBe('REDIRECT:/invite?token=room%2B1');
      expect(
        await outcome(() => LoginPage({ searchParams: Promise.resolve(query) }))
      ).toBe('REDIRECT:/invite?token=room%2B1');
    }
  );
});

describe('3 카카오 실패 뒤 이메일 로그인', () => {
  it('FUP-03 수업 초대로 돌아올 길을 싣고, 자동 참여 표시를 지운다', () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    window.history.replaceState(null, '', '/login?error=kakao_failed');

    renderHook(() =>
      useResumePendingInvite(new URLSearchParams('error=kakao_failed'))
    );

    const next = new URL(window.location.href);
    expect(next.searchParams.get('redirect')).toBe('/invite-return?kind=class');
    expect(next.searchParams.has('token')).toBe(false);
    expect(readPendingInvite()).toEqual({
      kind: 'study-room',
      token: 'room-1',
    });
  });
});

describe('4·8 프로필을 만들며 참여하는 길', () => {
  it('FUP-08 성공하면 연결 안내를 적고 수업 화면으로 간다', async () => {
    const { result } = renderHook(() => useAcceptInvitation(), { wrapper });
    await act(() => result.current.acceptInvitation('room-1', 11));

    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/7/lesson');
    expect(
      JSON.parse(
        window.sessionStorage.getItem('odokgong.just-connected') ?? '{}'
      )
    ).toEqual({ memberId: 11, studyRoomId: 7, teacherName: '김도윤' });
  });

  it('FUP-04 거절: 끝난 수업이면 끝난 수업 글을 보인다', async () => {
    mocks.accept.mockRejectedValue(coded('STUDY_ROOM_CLOSED', 400));
    const { result } = renderHook(() => useAcceptInvitation(), { wrapper });
    await act(() => result.current.acceptInvitation('room-1', 11));

    expect(mocks.replace).toHaveBeenCalledWith('/invite/error?reason=CLOSED');
  });

  it('FUP-08 옛 성공 화면 주소는 내 수업으로 돌린다', async () => {
    expect(await outcome(() => SuccessPage())).toBe(
      'REDIRECT:/mypage?tab=profile'
    );
  });
});

describe('5 적어 둔 초대를 잃었을 때', () => {
  it('FUP-05 말없이 대시보드로 보내지 않고 안내와 나갈 단추를 보인다', async () => {
    render(<InviteReturn />);

    expect(
      await screen.findByRole('heading', {
        name: '받았던 초대 링크를 다시 열어 주세요',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '오독공 홈으로' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});

describe('6 회원 정보를 못 읽었을 때', () => {
  it('FUP-06 비회원으로 다루지 않고 다시 불러오며, 자동 참여 표시를 남긴다', async () => {
    window.sessionStorage.setItem(
      'odok:join-on-return',
      JSON.stringify({ token: 'room-1', at: Date.now() })
    );
    mocks.session.status = 'error';
    mocks.session.member = null;
    open();

    const retry = await screen.findByRole('button', { name: '다시 불러오기' });
    expect(screen.queryByRole('button', { name: '참여하기' })).toBeNull();
    fireEvent.click(retry);
    expect(mocks.session.refresh).toHaveBeenCalled();
    expect(window.sessionStorage.getItem('odok:join-on-return')).not.toBeNull();
  });
});

describe('7 결과 화면이 바뀔 때의 초점', () => {
  it('FUP-07 새 제목으로 초점이 가고 설명이 이어 읽힌다', async () => {
    mocks.accept.mockRejectedValue(coded('STUDY_ROOM_CAPACITY_EXCEEDED', 400));
    open();
    await pressJoin();

    const title = await screen.findByRole('heading', {
      name: '지금은 자리가 없어요',
    });
    expect(title).toHaveFocus();
    expect(title).toHaveAccessibleDescription(/선생님에게 알려 주세요/);
  });
});

describe('9·10 이미 참여 중과 조회 실패', () => {
  const pressOpen = async (label: string) => {
    mocks.accept.mockRejectedValue(coded('DUPLICATED_INVITEE', 400));
    open();
    await pressJoin();
    const button = await screen.findByRole('button', { name: label });
    await act(async () => {
      fireEvent.click(button);
    });
  };

  it('POL-03 참여한 수업이 하나뿐이고 그 수업이면 바로 연다', async () => {
    mocks.rooms = [{ id: 7, name: '고2 대수 화목반' }];
    await pressOpen('수업 열기');

    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/7/lesson');
  });

  it.each([
    [
      '둘 이상',
      [
        { id: 7, name: '고2 대수 화목반' },
        { id: 8, name: '기하' },
      ],
    ],
    ['하나지만 다른 수업(승인 대기)', [{ id: 8, name: '기하' }]],
    ['없음', []],
  ])('POL-03 %s 이면 수업 목록 칸으로 간다', async (_, rooms) => {
    mocks.rooms = rooms;
    await pressOpen('내 수업 보기');

    expect(mocks.replace).toHaveBeenCalledWith('/mypage?tab=profile#my-rooms');
  });

  it('FUP-10 초대 조회가 500 이면 다시 불러오기를 보인다', async () => {
    mocks.info.mockRejectedValue(coded(undefined, 500));
    open();

    expect(
      await screen.findByRole('heading', { name: '초대장을 불러오지 못했어요' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다시 불러오기' })
    ).toBeInTheDocument();
  });
});

describe('11 카카오를 그만둔 탭', () => {
  const pressedKakao = () =>
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });

  it('FUP-11 초대장이 다시 열리면 앞의 자동 참여 뜻을 버린다', async () => {
    pressedKakao();
    open();
    await joinButton();

    expect(readPendingInvite()).toEqual({
      kind: 'study-room',
      token: 'room-1',
    });
  });

  it('FUP-11 뒤로 가기로 되살아난 화면(pageshow)에서도 버린다', async () => {
    open();
    await joinButton();
    pressedKakao();
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));

    expect(readPendingInvite()?.join).toBeUndefined();
  });
});

describe('후속 2: 정지 계정과 카카오를 거쳐 온 표시', () => {
  it('POL-05 정지된 계정이면 다시 누르라 하지 않고 다른 계정 로그인을 보인다', async () => {
    mocks.accept.mockRejectedValue(coded('ACCOUNT_REVOKED', 403));
    open();
    await pressJoin();

    expect(
      await screen.findByRole('heading', { name: '이용이 정지된 계정이에요' })
    ).toHaveFocus();
    expect(
      screen.getByRole('button', { name: '다른 계정으로 로그인' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '참여하기' })).toBeNull();
  });

  it.each([
    [
      '카카오 콜백이 돌려보낸 주소',
      '/invite-return?kind=class&via=kakao',
      true,
    ],
    ['이메일 로그인이나 직접 연 주소', '/invite-return?kind=class', false],
  ])('POL-08 %s 에서만 자동 참여 표시를 쓴다', async (_, url, marked) => {
    window.history.replaceState(null, '', url);
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    render(<InviteReturn />);

    await waitFor(() => expect(mocks.open).toHaveBeenCalled());
    expect(window.sessionStorage.getItem('odok:join-on-return') !== null).toBe(
      marked
    );
  });
});
