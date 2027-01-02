import InvitePage from '@/app/(public)/invite/page';
import { shellKeys } from '@/entities/shell';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// 시안 3.1.12 pub.invite 의 상태와 누름. 조회·참여는 저장소에서 가짜로 답한다.
const mocks = vi.hoisted(() => ({
  search: 'token=t%2F1',
  session: {
    status: 'authenticated',
    member: null as { id: number; role: string; name: string } | null,
  },
  replace: vi.fn(),
  push: vi.fn(),
  info: vi.fn(),
  accept: vi.fn(),
  logout: vi.fn(),
  clearMember: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/features/study-rooms/hooks', () => ({
  useStudentStudyRoomsQuery: () => ({ data: [], isLoading: false }),
}));
vi.mock('next/navigation', () => ({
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
vi.mock('@/entities/member', () => ({
  repository: { member: { logout: mocks.logout } },
}));
vi.mock('@/store', () => ({
  useMemberStore: { getState: () => ({ clearMember: mocks.clearMember }) },
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHSliceEnabled: () => true,
  isMvpHShellEnabled: () => true,
}));

const INFO = {
  studyRoomName: '고2 대수 화목반',
  teacherName: '김도윤',
  message: '초대',
};
const STUDENT = { id: 11, role: 'ROLE_STUDENT', name: '한서연' };
const failure = (code?: string, status?: number) => ({
  isAxiosError: true,
  response: status ? { status, data: { code } } : undefined,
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
const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const JOINED = { studyRoomResponse: { id: 7, teacherName: '김도윤' } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.search = 'token=t%2F1';
  mocks.session = { status: 'authenticated', member: STUDENT };
  mocks.info.mockReset().mockResolvedValue(INFO);
  mocks.accept.mockReset().mockResolvedValue(JOINED);
});

describe('초대장의 상태', () => {
  it('INV-V-LOAD 불러오는 중', () => {
    mocks.info.mockReturnValue(new Promise(() => {}));
    open();
    expect(screen.getByRole('status')).toHaveTextContent(
      '초대장을 불러오는 중이에요'
    );
  });

  it('INV-V-GUEST 비회원은 초대장과 가입 안내를 보고, 이름은 녹화에서 가린다', async () => {
    mocks.session = { status: 'unauthenticated', member: null };
    open();
    const title = await screen.findByRole('heading', {
      name: '고2 대수 화목반',
    });
    expect(title.closest('[data-clarity-mask="True"]')).not.toBeNull();
    expect(screen.getByText('김도윤 선생님이 초대했어요')).toBeInTheDocument();
    expect(
      screen.getByText('내 노트와 수업 문제 풀이, 최근 학습 기록')
    ).toBeInTheDocument();
    expect(
      screen.getByText('처음이면 카카오로 가입한 뒤 바로 연결돼요.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/학생으로 로그인돼 있어요/)).toBeNull();
    expect(mocks.info).toHaveBeenCalledWith('t/1');
  });

  it('INV-V-LOGIN 비회원의 참여하기는 카카오 창을 열고 참여 요청을 보내지 않는다', async () => {
    mocks.session = { status: 'unauthenticated', member: null };
    open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');
    expect(
      screen.getByRole('dialog', { name: '카카오로 이어서 참여해요' })
    ).toBeInTheDocument();
    expect(screen.getByText('카카오로 계속하기')).toBeInTheDocument();
    // 새 가입은 카카오만. 기존 이메일 회원의 길은 작은 링크 하나로 남긴다.
    expect(
      screen.getByRole('link', { name: '기존 이메일 회원 로그인' })
    ).toHaveAttribute(
      'href',
      '/login?email=1&redirect=%2Finvite-return%3Fkind%3Dclass'
    );
    expect(mocks.accept).not.toHaveBeenCalled();
    await press('닫기');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('INV-V-STUDENT 학생은 이름이 보이고 참여하면 그 수업으로 간다(C12)', async () => {
    open();
    expect(
      await screen.findByText('한서연 학생으로 로그인돼 있어요')
    ).toHaveAttribute('data-clarity-mask', 'True');
    await press('참여하기');
    expect(mocks.accept).toHaveBeenCalledWith('t/1', { ownNotice: true });
    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/7/lesson');
  });

  it('INV-V-TRACK 참여하면 메뉴가 보는 학생 구분을 다시 읽는다', async () => {
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');

    await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalled());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: shellKeys.track() });
    invalidate.mockRestore();
  });

  it('INV-V-BUSY 참여하는 중에는 두 번 눌러도 요청은 한 번이다', async () => {
    const response = deferred<typeof JOINED>();
    mocks.accept.mockReturnValue(response.promise);
    open();
    await screen.findByRole('button', { name: '참여하기' });
    const button = screen.getByRole('button', { name: '참여하기' });
    await act(async () => {
      fireEvent.click(button);
      fireEvent.click(button);
    });
    expect(screen.getByRole('button', { name: /연결하는 중/ })).toBeDisabled();
    await press('거절하기');
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(mocks.accept).toHaveBeenCalledTimes(1);
    // 진행 중인 요청은 모듈에 남으므로 이 시험 안에서 끝낸다.
    await act(async () => response.resolve(JOINED));
  });

  it('INV-V-FAIL 참여에 실패하면 초대장에 머물고 다시 누를 수 있다', async () => {
    mocks.accept.mockRejectedValueOnce(failure('INTERNAL_SERVER_ERROR', 500));
    open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');
    expect(screen.getByRole('alert')).toHaveTextContent(
      '참여하지 못했어요. 다시 눌러 주세요'
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    await press('참여하기');
    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/7/lesson');
  });

  it.each([
    ['INVITATION_EXPIRED', 410, '쓸 수 없는 링크예요'],
    ['STUDY_ROOM_NOT_EXIST', 404, '쓸 수 없는 링크예요'],
    ['STUDY_ROOM_CAPACITY_EXCEEDED', 400, '지금은 자리가 없어요'],
    ['STUDY_ROOM_CLOSED', 409, '끝난 수업이에요'],
    ['DUPLICATED_INVITEE', 400, '이미 참여 중인 수업이에요'],
  ])(
    'INV-V-CODE 참여 응답 %s 는 같은 자리에서 보인다',
    async (code, status, title) => {
      mocks.accept.mockRejectedValue(failure(code, status));
      open();
      await screen.findByRole('button', { name: '참여하기' });
      await press('참여하기');
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
      expect(mocks.replace).not.toHaveBeenCalled();
      expect(mocks.push).not.toHaveBeenCalled();
    }
  );

  it('INV-V-IN 참여한 수업을 모르면 수업 목록으로 간다(같은 이름의 다른 수업을 열지 않는다)', async () => {
    mocks.accept.mockRejectedValue(failure('DUPLICATED_INVITEE', 400));
    open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');
    await press('내 수업 보기');
    expect(mocks.replace).toHaveBeenCalledWith('/mypage?tab=profile#my-rooms');
  });

  it('INV-V-OFF 꺼진 링크는 주소를 옮기지 않고 할 수 있는 일을 말한다', async () => {
    mocks.info.mockRejectedValue(failure('INVITATION_EXPIRED', 410));
    open();
    expect(
      await screen.findByText('선생님에게 새 링크를 받아 주세요.')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '오독공 홈으로' })).toHaveAttribute(
      'href',
      '/login'
    );
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('INV-V-NET 불러오지 못하면 다시 불러온다', async () => {
    mocks.info.mockRejectedValueOnce(failure());
    open();
    expect(
      await screen.findByText('초대장을 불러오지 못했어요')
    ).toBeInTheDocument();
    await press('다시 불러오기');
    expect(
      await screen.findByRole('button', { name: '참여하기' })
    ).toBeInTheDocument();
    expect(mocks.info).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['ROLE_TEACHER', '선생님'],
    ['ROLE_PARENT', '학부모'],
    ['ROLE_ADMIN', '관리자'],
  ])('INV-V-ROLE %s 는 학생 계정 안내를 본다', async (role, word) => {
    mocks.session = { status: 'authenticated', member: { ...STUDENT, role } };
    open();
    expect(
      await screen.findByText(`지금은 ${word} 계정으로 로그인돼 있어요.`)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '참여하기' })).toBeNull();
  });

  it('INV-V-ROLE-OUT 로그아웃에 실패하면 알리고 그대로 둔다', async () => {
    mocks.session = {
      status: 'authenticated',
      member: { ...STUDENT, role: 'ROLE_TEACHER' },
    };
    mocks.logout.mockRejectedValue(failure());
    open();
    await screen.findByRole('button', { name: '로그아웃하고 학생으로 열기' });
    await press('로그아웃하고 학생으로 열기');
    expect(mocks.toast).toHaveBeenCalledWith(
      '로그아웃하지 못했어요. 다시 눌러 주세요',
      { plain: true }
    );
    expect(mocks.clearMember).not.toHaveBeenCalled();
  });

  it('INV-V-ROLE-CLEAN 로그아웃하고 학생으로 열면 앞 회원의 연결 안내와 초대를 지운다', async () => {
    mocks.session = {
      status: 'authenticated',
      member: { ...STUDENT, role: 'ROLE_TEACHER' },
    };
    mocks.logout.mockResolvedValue(undefined);
    window.sessionStorage.setItem('odokgong.just-connected', '{}');
    window.sessionStorage.setItem('odok:pending-invite', '{}');
    open();
    await screen.findByRole('button', { name: '로그아웃하고 학생으로 열기' });
    await press('로그아웃하고 학생으로 열기');
    expect(window.sessionStorage.getItem('odokgong.just-connected')).toBeNull();
    expect(window.sessionStorage.getItem('odok:pending-invite')).toBeNull();
    expect(mocks.clearMember).toHaveBeenCalled();
  });

  it('INV-V-NO 거절하기는 연결하지 않고 그대로 머문다', async () => {
    open();
    await screen.findByRole('button', { name: '거절하기' });
    await press('거절하기');
    expect(mocks.toast).toHaveBeenCalledWith(
      '참여하지 않았어요. 마음이 바뀌면 이 링크를 다시 열어 주세요',
      { plain: true }
    );
    expect(mocks.accept).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('INV-V-MEMBER 프로필 전 회원은 token 을 지닌 채 프로필 만들기로 간다', async () => {
    mocks.session = {
      status: 'authenticated',
      member: { ...STUDENT, role: 'ROLE_MEMBER' },
    };
    open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');
    expect(mocks.push).toHaveBeenCalledWith('/select-role?token=t%2F1');
    expect(mocks.accept).not.toHaveBeenCalled();
  });

  it('INV-V-LATE 화면을 떠난 뒤 온 응답으로는 옮기지 않는다', async () => {
    const response = deferred<typeof JOINED>();
    mocks.accept.mockReturnValue(response.promise);
    const view = open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');
    view.unmount();
    await act(async () => response.resolve(JOINED));
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('INV-V-SWITCH 회원이 바뀌면 앞 회원의 응답을 버리고 새 회원이 다시 누른다', async () => {
    const response = deferred<typeof JOINED>();
    mocks.accept.mockReturnValueOnce(response.promise);
    const view = open();
    await screen.findByRole('button', { name: '참여하기' });
    await press('참여하기');
    mocks.session = {
      status: 'authenticated',
      member: { id: 12, role: 'ROLE_STUDENT', name: '이준호' },
    };
    view.again();
    await act(async () => response.resolve(JOINED));
    expect(mocks.replace).not.toHaveBeenCalled();
    mocks.accept.mockResolvedValue({
      studyRoomResponse: { id: 9, teacherName: '김도윤' },
    });
    await press('참여하기');
    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/9/lesson');
  });

  it('INV-V-CODEFORM token 이 없으면 코드를 넣는 칸이다', async () => {
    mocks.search = '';
    open();
    fireEvent.change(screen.getByLabelText('초대 코드'), {
      target: { value: ' ab/1 ' },
    });
    await press('들어가기');
    expect(mocks.push).toHaveBeenCalledWith('/invite?token=ab%2F1');
    expect(mocks.info).not.toHaveBeenCalled();
  });
});
