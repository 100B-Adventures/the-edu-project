import { apiFailure } from '@/features/alimtalk-consent/test-utils';
import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SocialSelectRole } from './social-select-role';

let query = '';
const mocks = vi.hoisted(() => ({
  put: vi.fn(),
  push: vi.fn(),
  memberInfo: vi.fn(),
  preview: vi.fn(),
  roomInfo: vi.fn(),
  acceptRoom: vi.fn(),
  info: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('react-toastify', () => ({ toast: { info: mocks.info } }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ refresh: vi.fn(async () => ({ id: 11 })) }),
}));
vi.mock('@/shared/api', () => ({
  api: {
    private: { put: mocks.put },
    public: {},
    bff: { client: { get: mocks.memberInfo } },
  },
  withSessionRefresh: (request: () => unknown) => request(),
}));
vi.mock('@/entities/teacher-invite', () => ({
  teacherInviteRepository: { preview: mocks.preview },
}));
vi.mock('@/entities/study-room', () => ({
  studyRoomRepository: { getInvitationInfo: mocks.roomInfo },
}));
vi.mock('@/features/invite/hooks', () => ({
  useAcceptInvitation: () => ({ acceptInvitation: mocks.acceptRoom }),
}));

const show = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <SocialSelectRole />
    </QueryClientProvider>
  );
const button = (name: string) => screen.getByRole('button', { name });
const choose = (name: string) =>
  fireEvent.click(screen.getByRole('radio', { name }));
const finish = () => {
  fireEvent.change(screen.getByLabelText('이름'), {
    target: { value: '김도윤' },
  });
  fireEvent.click(button('지금은 안 받을래요'));
};

beforeEach(() => {
  window.sessionStorage.clear();
  vi.clearAllMocks();
  mocks.put.mockResolvedValue({ data: null });
  mocks.preview.mockResolvedValue({ studentName: '한O연', valid: true });
  mocks.roomInfo.mockResolvedValue({ teacherName: '김도윤' });
});

describe('학생의 선생님 초대를 타고 온 가입(C13)', () => {
  beforeEach(() => {
    savePendingInvite({ kind: 'teacher', token: 'tk-1' });
    query = 'from=%2Finvite-return';
  });

  it('선생님이 골라져 있고 가입을 끝내면 초대 화면으로 돌아간다', async () => {
    show();

    expect(
      await screen.findByText('가입하면 한O연 학생의 초대로 돌아가요.')
    ).toBeVisible();
    expect(screen.getByRole('radio', { name: '선생님' })).toBeChecked();

    finish();
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/invite/tk-1')
    );
    expect(mocks.put.mock.calls[0]![1]).toEqual({
      role: 'ROLE_TEACHER',
      name: '김도윤',
    });
    expect(readPendingInvite()).toBeNull();
  });

  it('다른 유형을 고르면 알리고 가입은 막지 않는다', async () => {
    show();
    await screen.findByText('가입하면 한O연 학생의 초대로 돌아가요.');
    choose('학생');

    const notice = '선생님으로 가입해야 한O연 학생의 초대를 수락할 수 있어요';
    expect(screen.getByText(notice)).toBeVisible();
    choose('선생님');
    expect(screen.queryByText(notice)).toBeNull();
    choose('학생');

    finish();
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/invite/tk-1')
    );
  });

  it('돌아갈 곳이 초대가 아닌 가입은 적어 둔 초대를 쓰지 않는다', async () => {
    query = '';
    show();

    expect(screen.getByRole('radio', { name: '학생' })).toBeChecked();
    finish();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/dashboard'));
    expect(mocks.preview).not.toHaveBeenCalled();
  });
});

describe('수업 링크를 타고 온 가입(C12)', () => {
  beforeEach(() => {
    query = 'token=room-1';
  });

  it('학생이 골라져 있고 가입을 끝내면 그 수업 참여를 보낸다', async () => {
    show();

    expect(
      await screen.findByText('가입하면 김도윤 선생님 수업에 바로 연결돼요.')
    ).toBeVisible();
    finish();
    await waitFor(() =>
      expect(mocks.acceptRoom).toHaveBeenCalledWith('room-1', 11)
    );
  });

  it('선생님을 고르면 학생으로 가입해야 한다고 알린다', async () => {
    show();
    await screen.findByText('가입하면 김도윤 선생님 수업에 바로 연결돼요.');
    choose('선생님');

    expect(
      screen.getByText(
        '학생으로 가입해야 김도윤 선생님 수업에 참여할 수 있어요'
      )
    ).toBeVisible();
  });
});

describe('수업 링크 조회가 늦거나 끝난 가입', () => {
  const NOTICE = /내 노트와 수업 문제 풀이, 최근 학습 기록/;
  beforeEach(() => {
    query = 'token=room-1';
  });

  it.each([
    ['늦으면', () => new Promise(() => {})],
    ['실패하면', () => Promise.reject(apiFailure(500))],
  ])('POL-02 조회가 %s 기본 글로 참여를 알린다', async (_, answer) => {
    mocks.roomInfo.mockImplementation(answer);
    show();

    expect(
      await screen.findByText('가입하면 선생님 수업에 바로 연결돼요.')
    ).toBeVisible();
    expect(screen.getByText(NOTICE, { exact: false })).toBeTruthy();
  });

  it('POL-02 거절: 끝난 초대면 참여를 보내지 않고 가입만 한다', async () => {
    mocks.roomInfo.mockRejectedValue({
      isAxiosError: true,
      response: { status: 410, data: { code: 'INVITATION_EXPIRED' } },
    });
    show();
    await screen.findByText(/쓸 수 없는 링크예요/);
    finish();

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/dashboard'));
    expect(mocks.acceptRoom).not.toHaveBeenCalled();
  });
});

describe('카카오를 거쳐 온 가입의 안내', () => {
  const AUTO = '가입하면 김도윤 선생님 수업에 바로 연결돼요.';
  const MANUAL = '가입한 뒤 초대장에서 참여하기를 누르면 연결돼요.';
  const CLASS = '/invite-return?kind=class';

  it('POL2-04 참여하기를 누르고 온 길(via=kakao)은 바로 연결된다고 하고 그 주소로 돌려보낸다', async () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    query = `from=${encodeURIComponent(`${CLASS}&via=kakao`)}`;
    show();

    expect(await screen.findByText(AUTO)).toBeVisible();
    finish();
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(`${CLASS}&via=kakao`)
    );
    expect(readPendingInvite()).toMatchObject({ join: true });
  });

  it('POL2-04 거절: 로그인 화면에서 온 길은 참여하기를 눌러야 한다고 말한다', async () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1' });
    query = `from=${encodeURIComponent(CLASS)}`;
    show();

    expect(await screen.findByText(MANUAL)).toBeVisible();
    expect(screen.queryByText(AUTO)).toBeNull();
  });

  it('POL2-02 끝난 초대에서 선생님을 골라도 수업 참여 안내를 보이지 않는다', async () => {
    mocks.roomInfo.mockRejectedValue({
      isAxiosError: true,
      response: { status: 410, data: { code: 'INVITATION_EXPIRED' } },
    });
    query = 'token=room-1';
    show();
    await screen.findByText(/쓸 수 없는 링크예요/);
    choose('선생님');

    expect(screen.queryByText(/학생으로 가입해야/)).toBeNull();
  });
});

describe('첫 저장 응답을 잃은 뒤 다시 누름', () => {
  it('회원 정보를 읽는 동안 버튼을 잠그고, 끝난 가입을 알리고 이어 간다', async () => {
    query = '';
    let answer!: (value: unknown) => void;
    mocks.put.mockRejectedValue(apiFailure(403));
    mocks.memberInfo.mockReturnValue(
      new Promise((resolve) => (answer = resolve))
    );
    show();
    finish();

    await waitFor(() => expect(mocks.memberInfo).toHaveBeenCalled());
    await waitFor(() => expect(button('지금은 안 받을래요')).toBeDisabled());
    fireEvent.click(button('지금은 안 받을래요'));
    expect(mocks.put).toHaveBeenCalledTimes(1);

    answer({ data: { role: 'ROLE_STUDENT' } });
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/dashboard'));
    expect(mocks.info).toHaveBeenCalledWith(
      '가입은 끝났어요. 카카오톡 알림은 마이페이지에서 확인해 주세요'
    );
  });
});

describe('적어 둔 초대 없이 초대로 돌아가야 하는 가입', () => {
  it('선생님을 고르고 초대 링크를 다시 열라고 알린다', async () => {
    query = 'redirect=%2Finvite-return';
    show();

    expect(
      await screen.findByText(
        '가입을 끝내고, 받았던 초대 링크를 다시 열어 주세요.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '선생님' })).toBeChecked();
  });
});

describe('수업 초대를 카카오로 다녀온 가입', () => {
  beforeEach(() => {
    query = 'from=%2Finvite-return%3Fkind%3Dclass';
  });

  it('KKO-MEMBER 학생이 골라져 있고, 여기서는 참여를 부르지 않고 초대 화면으로 돌려보낸다', async () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    mocks.put.mockResolvedValue({ data: null });
    query = 'from=%2Finvite-return%3Fkind%3Dclass%26via%3Dkakao';
    show();

    expect(
      await screen.findByText('가입하면 김도윤 선생님 수업에 바로 연결돼요.')
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '학생' })).toBeChecked();
    finish();

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/invite-return?kind=class&via=kakao'
      )
    );
    expect(mocks.acceptRoom).not.toHaveBeenCalled();
    // 돌아갈 화면이 한 번 참여하도록 적어 둔 초대는 그대로 둔다.
    expect(readPendingInvite()?.join).toBe(true);
  });

  it('KKO-MEMBER-LOST 적어 둔 초대를 잃어도 선생님으로 고르지 않는다', async () => {
    show();

    expect(
      await screen.findByText(
        '가입을 끝내고, 받았던 초대 링크를 다시 열어 주세요.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '학생' })).toBeChecked();
  });
});
