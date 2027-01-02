import InvitePage from '@/app/(public)/invite/page';
import { InviteReturn } from '@/features/invite/components/invite-return';
import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 초대장 → 카카오(밖) → /invite-return → 초대장. 한 탭의 저장소를 그대로 이어 본다.
const mocks = vi.hoisted(() => ({
  session: {
    status: 'unauthenticated',
    member: null as { id: number; role: string; name: string } | null,
  },
  search: 'token=room-1',
  replace: vi.fn(),
  push: vi.fn(),
  open: vi.fn(),
  info: vi.fn(),
  accept: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('@/features/invite/lib/open-token-page', () => ({
  openTokenPage: mocks.open,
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
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHSliceEnabled: () => true,
  isMvpHShellEnabled: () => true,
}));

const STUDENT = { id: 11, role: 'ROLE_STUDENT', name: '한서연' };
const page = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InvitePage />
    </QueryClientProvider>
  );
const ready = () => screen.findByRole('button', { name: '참여하기' });
const signIn = (role = 'ROLE_STUDENT') => {
  mocks.session = { status: 'authenticated', member: { ...STUDENT, role } };
};
let returnUrl = '/';
/** 비회원이 초대장에서 창의 한 링크를 누르고 화면을 떠난다. */
const leaveBy = async (linkName: string) => {
  const view = page();
  await ready();
  fireEvent.click(screen.getByRole('button', { name: '참여하기' }));
  const link = screen.getByRole('link', { name: linkName });
  // 서버는 state 의 from 주소로 돌려보낸다. 이메일 로그인 링크는 redirect 주소다.
  const url = new URL(link.getAttribute('href')!, window.location.origin);
  const state = url.searchParams.get('state');
  returnUrl = state
    ? decodeURIComponent(state.slice('from:'.length))
    : url.searchParams.get('redirect')!;
  fireEvent.click(link);
  view.unmount();
};
const comeBack = async () => {
  window.history.replaceState(null, '', returnUrl);
  const view = render(<InviteReturn />);
  await waitFor(() =>
    expect(mocks.open).toHaveBeenCalledWith('/invite?token=room-1')
  );
  view.unmount();
};
/** 초대장이 뜨고 효과가 다 돈 뒤까지 기다린다. */
const settle = async () => {
  await screen.findByRole('heading');
  await act(async () => {});
};

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  returnUrl = '/';
  vi.clearAllMocks();
  mocks.session = { status: 'unauthenticated', member: null };
  mocks.info.mockResolvedValue({
    studyRoomName: '고2 대수 화목반',
    teacherName: '김도윤',
    message: '',
  });
  mocks.accept.mockResolvedValue({
    studyRoomResponse: { id: 7, teacherName: '김도윤' },
  });
});

describe('초대장에서 카카오를 다녀오는 길', () => {
  it('KKO-AUTO 돌아온 초대장이 한 번 참여하고 연결 안내를 남기며, 다시 열면 부르지 않는다', async () => {
    await leaveBy('카카오로 계속하기');
    await comeBack();
    signIn();
    const view = page();

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/7/lesson')
    );
    expect(mocks.accept).toHaveBeenCalledTimes(1);
    expect(
      JSON.parse(
        window.sessionStorage.getItem('odokgong.just-connected') ?? '{}'
      )
    ).toEqual({ memberId: 11, studyRoomId: 7, teacherName: '김도윤' });
    view.unmount();

    page();
    await ready();
    await settle();
    expect(mocks.accept).toHaveBeenCalledTimes(1);
  });

  it('KKO-RELOAD 초대장이 뜨기 전에 화면이 새로 읽혀도 한 번 참여한다', async () => {
    await leaveBy('카카오로 계속하기');
    await comeBack();
    signIn();
    mocks.info.mockReturnValueOnce(new Promise(() => {}));
    page().unmount();
    page();

    await waitFor(() => expect(mocks.accept).toHaveBeenCalledTimes(1));
  });

  it('KKO-STALE 앞 사람이 남긴 초대가 있어도 링크를 그냥 연 사람은 참여하지 않는다', async () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    signIn();
    page();

    await ready();
    await settle();
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it('KKO-EMAIL 이메일 로그인으로 돌아오면 참여하기를 눌러야 한다', async () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    await leaveBy('기존 이메일 회원 로그인');
    expect(readPendingInvite()).toEqual({
      kind: 'study-room',
      token: 'room-1',
    });
    await comeBack();
    signIn();
    page();

    await ready();
    await settle();
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it('KKO-TEACHER 선생님 계정으로 돌아오면 부르지 않고 학생 계정 안내를 본다', async () => {
    await leaveBy('카카오로 계속하기');
    await comeBack();
    signIn('ROLE_TEACHER');
    page();

    expect(
      await screen.findByText('학생 계정으로 열어야 해요')
    ).toBeInTheDocument();
    await settle();
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it('KKO-PROFILE 프로필 전 회원은 부르지 않는다', async () => {
    await leaveBy('카카오로 계속하기');
    await comeBack();
    signIn('ROLE_MEMBER');
    page();

    await ready();
    await settle();
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it('KKO-LINKS 두 링크의 주소에 토큰이 없다', async () => {
    page();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: '참여하기' }));
    for (const name of ['카카오로 계속하기', '기존 이메일 회원 로그인']) {
      const href = screen.getByRole('link', { name }).getAttribute('href')!;
      expect(decodeURIComponent(href)).not.toContain('room-1');
    }
  });
});
