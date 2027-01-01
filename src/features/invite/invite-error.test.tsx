import InvitePage from '@/app/(public)/invite/page';
import { InviteErrorContent } from '@/features/invite/components/invite-error-content';
import { useAcceptInvitation } from '@/features/invite/hooks/use-accept-invitation';
import { render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  accept: vi.fn(),
  push: vi.fn(),
  invitation: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  useSearchParams: () => new URLSearchParams('token=t%2F1'),
}));
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ member: null }),
}));
vi.mock('@/features/invite/hooks', () => ({
  useInvitation: mocks.invitation,
}));
vi.mock('@/features/invite/components/invite-letter', () => ({
  InviteLetter: () => <div>초대장</div>,
}));
vi.mock('@/features/invite/components/invite-login-modal', () => ({
  InviteLoginModal: () => null,
}));
vi.mock('@/features/invite/components/invite-exit-modal', () => ({
  InviteExitModal: () => null,
}));
vi.mock('@/entities/study-room', () => ({
  studyRoomRepository: { student: { acceptInvitation: mocks.accept } },
}));

const failure = (code?: string, status?: number) => ({
  isAxiosError: true,
  response: status ? { status, data: { code } } : undefined,
});

describe('초대 수락 실패의 응답별 화면', () => {
  beforeEach(() => {
    mocks.replace.mockClear();
    mocks.accept.mockReset();
  });

  it.each([
    ['없거나 꺼진 링크', failure('INVITATION_EXPIRED', 410), 'EXPIRED_LINK'],
    [
      '수락하는 사이 수업이 사라짐',
      failure('STUDY_ROOM_NOT_EXIST', 404),
      'EXPIRED_LINK',
    ],
    ['이미 참여', failure('DUPLICATED_INVITEE', 409), 'ALREADY_PARTICIPATED'],
    [
      '정원 초과',
      failure('STUDY_ROOM_CAPACITY_EXCEEDED', 400),
      'STUDY_ROOM_CAPACITY_EXCEEDED',
    ],
    [
      '서버 오류',
      failure('INTERNAL_SERVER_ERROR', 500),
      'INVALID_LINK&token=t%2F1',
    ],
    ['인터넷 끊김', failure(), 'INVALID_LINK&token=t%2F1'],
  ])('INV-ERR %s', async (_name, error, expected) => {
    mocks.accept.mockRejectedValue(error);
    const { result } = renderHook(() => useAcceptInvitation());

    await result.current.acceptInvitation('t/1');

    expect(mocks.replace).toHaveBeenCalledWith(
      `/invite/error?reason=${expected}`
    );
  });

  it('INV-ERR-UI 열지 못한 화면은 같은 링크를 다시 여는 단추를 준다', () => {
    render(
      <InviteErrorContent
        reason="INVALID_LINK"
        token="t/1"
      />
    );

    expect(screen.getByText('지금 링크를 열지 못했어요')).toBeInTheDocument();
    expect(screen.getByText('잠시 뒤 다시 열어 주세요.')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '다시 시도' }).getAttribute('href')
    ).toBe('/invite?token=t%2F1');
  });

  it('INV-ERR-UI 거절: token 이 없거나 만료 화면이면 다시 시도가 없다', () => {
    const view = render(<InviteErrorContent reason="INVALID_LINK" />);
    expect(screen.queryByRole('link', { name: '다시 시도' })).toBeNull();

    view.rerender(
      <InviteErrorContent
        reason="EXPIRED_LINK"
        token="t/1"
      />
    );
    expect(screen.queryByRole('link', { name: '다시 시도' })).toBeNull();
  });
});

describe('초대 링크 첫 화면의 분기', () => {
  beforeEach(() => {
    mocks.push.mockClear();
    mocks.invitation.mockReset();
  });

  it.each([
    ['만료', failure('INVITATION_EXPIRED', 410), 'EXPIRED_LINK'],
    [
      '그 밖의 오류',
      failure('INTERNAL_SERVER_ERROR', 500),
      'INVALID_LINK&token=t%2F1',
    ],
    ['인터넷 끊김', failure(), 'INVALID_LINK&token=t%2F1'],
  ])('INV-OPEN %s', (_name, error, expected) => {
    mocks.invitation.mockReturnValue({ error, isLoading: false });

    render(<InvitePage />);

    expect(mocks.push).toHaveBeenCalledWith(`/invite/error?reason=${expected}`);
  });

  it('INV-OPEN 정상이면 초대장을 보여 주고 옮기지 않는다', () => {
    mocks.invitation.mockReturnValue({
      data: {},
      error: null,
      isLoading: false,
    });

    render(<InvitePage />);

    expect(screen.getByText('초대장')).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
