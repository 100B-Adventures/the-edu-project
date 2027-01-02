import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PublicTeacherInvite } from './public-teacher-invite';

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  accept: vi.fn(),
  push: vi.fn(),
  logout: vi.fn(),
  refresh: vi.fn(),
  tracked: vi.fn(),
  memberRole: vi.fn(),
  session: { status: 'unauthenticated', member: null as unknown },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(''),
}));
vi.mock('@/entities/teacher-invite', () => ({
  teacherInviteRepository: mocks,
}));
vi.mock('@/entities/member', () => ({
  repository: { member: { logout: mocks.logout } },
}));
vi.mock('@/features/auth/services/api', () => ({
  authService: { getMemberRole: mocks.memberRole },
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ ...mocks.session, refresh: mocks.refresh }),
}));
vi.mock('@/shared/lib/analytics', () => ({
  trackAuthKakaoLoginClick: vi.fn(),
  trackTeacherInviteAcceptSuccess: mocks.tracked,
}));

const as = (role: string, id = 7) => {
  mocks.session = {
    status: 'authenticated',
    member: { id, role, name: '김도윤' },
  };
};
const view = () => (
  <QueryClientProvider client={client}>
    <PublicTeacherInvite token="tk-1" />
  </QueryClientProvider>
);
let client: QueryClient;
const accepted = {
  teacherId: 7,
  studentId: 8,
  studyRoomId: 9,
  inviteStatus: 'ACCEPTED',
  acceptedAt: '2027-01-02T00:00:00',
};
const failure = (status: number, code: string) => ({
  isAxiosError: true,
  response: { status, data: { code, message: code } },
});

beforeEach(() => {
  client = new QueryClient();
  window.sessionStorage.clear();
  vi.clearAllMocks();
  mocks.session = { status: 'unauthenticated', member: null };
  mocks.preview.mockResolvedValue({ studentName: '한O연', valid: true });
  mocks.memberRole.mockResolvedValue('ROLE_TEACHER');
});

describe('학생이 보낸 선생님 초대 화면(pub.tinvite)', () => {
  it('비회원은 카카오와 기존 이메일 회원 로그인만 본다. 주소에 토큰이 없다', async () => {
    render(view());
    const kakao = await screen.findByRole('link', {
      name: '카카오로 계속하기',
    });
    const email = screen.getByRole('link', { name: '기존 이메일 회원 로그인' });

    expect(kakao.getAttribute('href')).not.toContain('tk-1');
    expect(email).toHaveAttribute(
      'href',
      '/login?email=1&redirect=%2Finvite-return'
    );
    expect(screen.queryByLabelText('비밀번호')).toBeNull();
    fireEvent.click(email);
    expect(readPendingInvite()).toEqual({ kind: 'teacher', token: 'tk-1' });
  });

  it('선생님은 수락하기를 두 번 눌러도 한 번 보내고, 수업 열기는 그 수업으로 간다', async () => {
    as('ROLE_TEACHER');
    let answer!: (value: unknown) => void;
    mocks.accept.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(view());
    const ok = await screen.findByRole('button', { name: '수락하기' });
    expect(screen.getByText('김도윤 선생님으로 로그인돼 있어요')).toBeVisible();

    fireEvent.click(ok);
    fireEvent.click(ok);
    expect(
      await screen.findByRole('button', { name: /연결하는 중/ })
    ).toBeDisabled();
    expect(mocks.accept).toHaveBeenCalledTimes(1);
    expect(mocks.accept).toHaveBeenCalledWith('tk-1', {
      mode: 'EXISTING_ACCOUNT',
    });

    answer(accepted);
    expect(
      await screen.findByRole('heading', { name: '한O연 학생과 연결됐어요' })
    ).toBeVisible();
    expect(screen.getByRole('link', { name: '수업 열기' })).toHaveAttribute(
      'href',
      '/study-rooms/9/lesson'
    );
  });

  it('응답이 늦게 온 사이 회원이 바뀌면 연결됨을 보이지 않는다', async () => {
    as('ROLE_TEACHER');
    let answer!: (value: unknown) => void;
    mocks.accept.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const screenView = render(view());
    fireEvent.click(await screen.findByRole('button', { name: '수락하기' }));
    await waitFor(() => expect(mocks.accept).toHaveBeenCalled());

    as('ROLE_STUDENT', 11);
    screenView.rerender(view());
    answer(accepted);

    expect(
      await screen.findByText('선생님 계정으로 열어야 해요')
    ).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('teacher-invite-accepted')).toBeNull();
  });

  it('수락이 실패하면 다시 누를 수 있다', async () => {
    as('ROLE_TEACHER');
    mocks.accept.mockRejectedValueOnce(new Error('down'));
    mocks.accept.mockResolvedValue(accepted);
    render(view());
    fireEvent.click(await screen.findByRole('button', { name: '수락하기' }));

    expect(
      await screen.findByText('연결하지 못했어요. 다시 눌러 주세요')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '수락하기' }));
    expect(await screen.findByTestId('teacher-invite-accepted')).toBeVisible();
  });

  it('누르는 사이 취소된 링크는 취소 화면이 된다', async () => {
    as('ROLE_TEACHER');
    mocks.accept.mockRejectedValue(failure(410, 'TEACHER_INVITE_REVOKED'));
    render(view());
    fireEvent.click(await screen.findByRole('button', { name: '수락하기' }));

    expect(
      await screen.findByRole('heading', {
        name: '학생이 이 링크를 취소했어요',
      })
    ).toBeVisible();
  });

  it.each([
    ['ROLE_STUDENT', '지금은 학생 계정으로', true],
    ['ROLE_PARENT', '지금은 보호자 계정으로', false],
  ])('%s 계정은 선생님 계정으로 열라고 알린다', async (role, lead, copy) => {
    as(role);
    mocks.logout.mockReturnValue(new Promise(() => undefined));
    render(view());

    expect(await screen.findByText(new RegExp(lead))).toBeVisible();
    expect(screen.queryByRole('button', { name: '링크 복사' }) !== null).toBe(
      copy
    );
    expect(screen.queryByRole('button', { name: '수락하기' })).toBeNull();
    const out = screen.getByRole('button', { name: '로그아웃하고 다시 열기' });
    fireEvent.click(out);
    expect(mocks.logout).toHaveBeenCalledOnce();
    expect(out).toBeDisabled();
  });

  it('프로필을 안 만든 회원은 만들고 돌아온다', async () => {
    as('ROLE_MEMBER');
    render(view());
    fireEvent.click(
      await screen.findByRole('button', { name: '프로필 만들기' })
    );

    expect(mocks.push).toHaveBeenCalledWith(
      '/select-role?from=%2Finvite-return'
    );
    expect(readPendingInvite()?.token).toBe('tk-1');
  });

  it('불러오기 실패는 다시 불러온다', async () => {
    mocks.preview.mockRejectedValueOnce(new Error('network'));
    render(view());
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 불러오기' })
    );

    expect(
      await screen.findByRole('link', { name: '카카오로 계속하기' })
    ).toBeVisible();
  });
});

describe('수락과 계정', () => {
  const press = async () =>
    fireEvent.click(await screen.findByRole('button', { name: '수락하기' }));

  it('TC-AN-001 분석 이벤트는 수락이 성공했을 때만 보낸다', async () => {
    as('ROLE_TEACHER');
    mocks.accept.mockRejectedValueOnce(failure(500, 'INTERNAL'));
    mocks.accept.mockResolvedValue(accepted);
    render(view());

    await press();
    await screen.findByText('연결하지 못했어요. 다시 눌러 주세요');
    expect(mocks.tracked).not.toHaveBeenCalled();
    await press();
    expect(
      await screen.findByRole('heading', { name: '한O연 학생과 연결됐어요' })
    ).toHaveFocus();
    expect(mocks.tracked).toHaveBeenCalledExactlyOnceWith('EXISTING_ACCOUNT');
  });

  it.each([
    ['TEACHER_INVITE_EXPIRED', '초대 링크가 만료됐어요'],
    ['TEACHER_INVITE_REVOKED', '학생이 이 링크를 취소했어요'],
    ['TEACHER_INVITE_ALREADY_USED', '이미 사용한 초대 링크예요'],
  ])(
    'POL2-03 수락을 눌러 %s 로 바뀌면 제목으로 초점을 옮긴다',
    async (code, name) => {
      as('ROLE_TEACHER');
      mocks.accept.mockRejectedValue(failure(409, code));
      render(view());

      await press();
      expect(await screen.findByRole('heading', { name })).toHaveFocus();
    }
  );

  it('정지된 선생님에게는 되풀이 안내 대신 이유를 알린다', async () => {
    as('ROLE_TEACHER');
    mocks.accept.mockRejectedValue(failure(409, 'TEACHER_LOGIN_REQUIRED'));
    mocks.memberRole.mockRejectedValue(failure(403, 'ACCOUNT_REVOKED'));
    render(view());

    await press();
    expect(
      await screen.findByRole('heading', { name: '이용이 정지된 계정이에요' })
    ).toHaveFocus();
    expect(screen.getByText('이용이 정지된 계정이에요')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '다른 계정으로 로그인' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '수락하기' })).toBeNull();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('로그아웃하고 다시 열기는 적어 둔 초대를 지운다', async () => {
    as('ROLE_PARENT');
    savePendingInvite({ kind: 'study-room', token: 'room-1' });
    mocks.logout.mockReturnValue(new Promise(() => {}));
    render(view());

    fireEvent.click(
      await screen.findByRole('button', { name: '로그아웃하고 다시 열기' })
    );
    expect(readPendingInvite()).toBeNull();
  });

  it('다른 계정으로 로그인은 초대를 지우지 않는다', async () => {
    as('ROLE_TEACHER');
    savePendingInvite({ kind: 'teacher', token: 'tk-1' });
    mocks.logout.mockReturnValue(new Promise(() => {}));
    render(view());

    fireEvent.click(
      await screen.findByRole('button', { name: '다른 계정으로 로그인' })
    );
    expect(readPendingInvite()).not.toBeNull();
  });
});
