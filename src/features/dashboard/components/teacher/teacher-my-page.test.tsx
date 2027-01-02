import { SessionProviderContext } from '@/providers/session/session-context';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { TeacherMyPage } from './teacher-my-page';

vi.mock('@/features/mypage/student/components/student-account-exit', () => ({
  StudentAccountExit: () => (
    <div data-testid="student-account-exit">
      <button type="button">로그아웃</button>
      <button type="button">탈퇴</button>
    </div>
  ),
}));
const roomMocks = vi.hoisted(() => ({
  oneRoom: false,
  loading: false,
  failed: false,
  refetch: vi.fn(),
}));
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    isError: roomMocks.failed,
    refetch: roomMocks.refetch,
    data:
      roomMocks.loading || roomMocks.failed
        ? undefined
        : roomMocks.oneRoom
          ? [
              { id: 1, name: '수업 A', studentId: 11 },
              { id: 1, name: '수업 A', studentId: 12 },
              { id: 1, name: '수업 A', studentId: 13 },
            ]
          : [
              { id: 1, name: '수업 A', studentId: 11 },
              { id: 2, name: '수업 B', studentId: 12 },
              { id: 3, name: '수업 C', studentId: 11 },
            ],
  }),
}));
// 카카오톡 줄은 자기 시험(alimtalk-consent-row.test.tsx)이 본다.
vi.mock('@/features/alimtalk-consent/components/alimtalk-consent-row', () => ({
  AlimtalkConsentRow: ({ role }: { role: string }) => (
    <div data-testid="alimtalk-consent-row">{role}</div>
  ),
}));
vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({ data: { balance: 1200 } }),
}));
vi.mock('@/features/profile-image/hooks/use-profile-image', () => ({
  useProfileImage: () => ({ data: { imageUrl: null } }),
}));
// 초대 창은 진짜를 띄운다. 창 안의 수업 목록과 두 구획만 대신한다.
const dialogRooms = vi.hoisted(() => ({
  state: 'ready' as 'ready' | 'empty' | 'loading' | 'error',
  refetch: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/study-rooms/hooks', () => ({
  useTeacherStudyRoomsQuery: () => ({
    isPending: dialogRooms.state === 'loading',
    isError: dialogRooms.state === 'error',
    refetch: dialogRooms.refetch,
    data:
      dialogRooms.state === 'ready'
        ? [
            { id: 1, name: '수업 A' },
            { id: 2, name: '수업 B' },
          ]
        : dialogRooms.state === 'empty'
          ? []
          : undefined,
  }),
}));
vi.mock(
  '@/features/study-rooms/components/student-invitation/invite-link-section',
  () => ({ InviteLinkSection: () => <p>링크 구획</p> })
);
vi.mock(
  '@/features/study-rooms/components/student-invitation/invite-request-sections',
  () => ({ InviteRequestSections: () => <p>요청 구획</p> })
);
const notifyMocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  allOn: true,
}));
vi.mock('@/features/settings/hooks/use-notification', () => ({
  useNotificationSettings: () => ({
    isLoading: false,
    data: [
      { category: 'ALL', enabled: notifyMocks.allOn },
      { category: 'TODAY_TASK', enabled: true },
      { category: 'PIN_ADDED', enabled: false },
      { category: 'COMMUNITY_COMMENT', enabled: true },
    ],
  }),
  useUpdateNotificationSetting: () => ({ mutate: notifyMocks.mutate }),
}));
vi.mock('@/layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

describe('TeacherMyPage 시안 t.tmy', () => {
  test('T-TMY-C9 시안에 없는 이번 주 사용·포인트 줄은 마이페이지에 없다(회장 12-21 결정 ⑦ A)', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(screen.queryByTestId('teacher-usage-line')).toBeNull();
    expect(screen.queryByText(/이번 주 사용/)).toBeNull();
  });

  test('T-TMY-1 프로필 카드는 이름과 고치기 링크를 둔다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    const card = screen.getByTestId('teacher-profile-card');
    expect(within(card).getByText('김선생')).toBeVisible();
    expect(within(card).getByRole('link', { name: '고치기' })).toHaveAttribute(
      'href',
      '/mypage?tab=profile'
    );
  });

  test('T-TMY-2 목록 카드는 로그인·내 수업·학생 초대·정산 순서이고 수업·학생 수는 목록에서 센다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    const list = screen.getByTestId('teacher-info-list');
    const titles = within(list)
      .getAllByRole('listitem')
      .map((item) => item.querySelector('b')?.textContent);
    expect(titles.slice(0, 4)).toEqual([
      '로그인',
      '내 수업',
      '학생 초대',
      '정산',
    ]);
    expect(screen.getByTestId('teacher-room-count')).toHaveTextContent(
      '3개 · 학생 2명'
    );
    expect(screen.getByTestId('teacher-invite-row')).toHaveTextContent(
      '링크나 이메일로 초대해요'
    );
    expect(screen.getByTestId('teacher-settlement-row')).toHaveTextContent(
      '준비 중이에요'
    );
  });

  test('T-TMY-3 알림 카드는 켜고 끄는 스위치 셋이고 누르면 서버 설정으로 저장한다(A176)', () => {
    render(<TeacherMyPage memberName="김선생" />);
    const notify = screen.getByTestId('teacher-notify-card');
    const switches = within(notify).getAllByRole('switch');
    expect(switches).toHaveLength(3);
    // 시안 t.tmy 순서: 선생님 핀 → 오늘 할 일 → 커뮤니티 댓글
    expect(switches[0]).not.toBeChecked();
    // 오늘 할 일은 보내는 일이 아직 없어 저장값과 관계없이 잠긴다(D-197).
    expect(switches[1]).not.toBeChecked();
    expect(switches[1]).toBeDisabled();
    expect(switches[1]).toHaveAccessibleDescription('준비 중이에요');
    expect(switches[2]).toBeChecked();
    fireEvent.click(switches[1]!);
    expect(notifyMocks.mutate).not.toHaveBeenCalled();
    fireEvent.click(switches[0]!);
    expect(notifyMocks.mutate).toHaveBeenCalledWith({
      category: 'PIN_ADDED',
      enabled: true,
    });
  });

  test('T-TMY-3c 전체 알림이 꺼져 있으면 저장된 종류가 켜짐이어도 셋 다 꺼짐으로 보이고, 누르면 그 종류를 켠다', () => {
    notifyMocks.allOn = false;
    render(<TeacherMyPage memberName="김선생" />);
    const switches = within(
      screen.getByTestId('teacher-notify-card')
    ).getAllByRole('switch');
    switches.forEach((item) => expect(item).not.toBeChecked());
    fireEvent.click(switches[2]!);
    expect(notifyMocks.mutate).toHaveBeenCalledWith({
      category: 'COMMUNITY_COMMENT',
      enabled: true,
    });
    notifyMocks.allOn = true;
  });

  test('T-TMY-3b 공개 두 줄은 설정을 읽는 곳이 아직 없어 스위치 없이 "준비 중이에요"로 둔다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    const pub = within(screen.getByTestId('teacher-public-card'));
    expect(pub.queryAllByRole('switch')).toHaveLength(0);
    expect(pub.getByText('내 노트')).toBeVisible();
    expect(pub.getByText('레벨 표시')).toBeVisible();
    expect(pub.getAllByText('준비 중이에요')).toHaveLength(2);
  });

  const openFromRow = () => {
    const row = screen.getByTestId('teacher-invite-row');
    fireEvent.click(row);
    return row;
  };

  test('T-TMY-4 학생 초대 칸을 누르면 초대 창이 열리고 수업을 고를 수 있다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(screen.queryByRole('dialog')).toBeNull();
    openFromRow();
    const dialog = within(screen.getByRole('dialog', { name: '학생 초대' }));
    expect(
      dialog.getByRole('combobox', { name: '어느 수업에 초대할까요?' })
    ).toBeInTheDocument();
    expect(dialog.getByText('링크 구획')).toBeInTheDocument();
    expect(dialog.getByText('요청 구획')).toBeInTheDocument();
  });

  test('T-TMY-4b 창을 닫으면 누른 칸으로 초점이 돌아온다', async () => {
    render(<TeacherMyPage memberName="김선생" />);
    const row = openFromRow();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(row).toHaveFocus());
  });

  test('T-TMY-4c 수업이 없으면 창이 수업부터 만들라고 알린다', () => {
    dialogRooms.state = 'empty';
    render(<TeacherMyPage memberName="김선생" />);
    openFromRow();
    expect(screen.getByText('아직 수업이 없어요')).toBeVisible();
    expect(
      screen.getByRole('button', { name: '첫 수업 만들기' })
    ).toBeVisible();
    dialogRooms.state = 'ready';
  });

  test('T-TMY-4d 창에서 수업 목록을 못 불러오면 다시 부를 수 있다', () => {
    dialogRooms.state = 'error';
    render(<TeacherMyPage memberName="김선생" />);
    openFromRow();
    expect(screen.getByText('수업 목록을 불러오지 못했어요.')).toBeVisible();
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /다시/,
      })
    );
    expect(dialogRooms.refetch).toHaveBeenCalled();
    dialogRooms.state = 'ready';
  });

  test('T-TMY-6 마이페이지 맨 아래에 로그아웃·탈퇴가 있다(시안 t.tmy, A177)', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(
      screen.getByRole('button', { name: '로그아웃' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '탈퇴' })).toBeInTheDocument();
  });

  test('T-TMY-7 수업을 불러오는 동안에도 "아직 수업이 없어요"를 보이지 않는다', () => {
    roomMocks.loading = true;
    dialogRooms.state = 'loading';
    render(<TeacherMyPage memberName="김선생" />);
    openFromRow();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('아직 수업이 없어요')).toBeNull();
    roomMocks.loading = false;
    dialogRooms.state = 'ready';
  });

  test('T-TMY-9 수업 조회가 실패하면 "내 수업" 줄이 알리고 다시 불러온다', () => {
    roomMocks.failed = true;
    render(<TeacherMyPage memberName="김선생" />);
    const row = within(screen.getByTestId('teacher-room-count'));
    expect(row.getByText('수업을 불러오지 못했어요')).toBeVisible();
    fireEvent.click(row.getByRole('button', { name: '다시 불러오기' }));
    expect(roomMocks.refetch).toHaveBeenCalled();
    // 못 읽은 것을 불러오는 중이거나 0개인 것처럼 말하지 않는다.
    expect(screen.getByTestId('teacher-room-count')).not.toHaveTextContent(
      /\d+개|불러오는 중/
    );
    roomMocks.failed = false;
  });

  test('T-TMY-9b "다시 불러오기"를 누른 뒤 초점은 "내 수업" 줄에 남는다', () => {
    roomMocks.failed = true;
    const { rerender } = render(<TeacherMyPage memberName="김선생" />);
    const retry = screen.getByRole('button', { name: '다시 불러오기' });
    retry.focus();
    fireEvent.click(retry);
    // 다시 부르는 동안 단추 줄은 링크 줄로 바뀐다.
    roomMocks.failed = false;
    roomMocks.loading = true;
    rerender(<TeacherMyPage memberName="김선생" />);
    expect(screen.getByTestId('teacher-room-count')).toHaveFocus();
    // 또 실패하면 새로 생긴 단추로 간다.
    roomMocks.loading = false;
    roomMocks.failed = true;
    rerender(<TeacherMyPage memberName="김선생" />);
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toHaveFocus();
    roomMocks.failed = false;
  });

  test('T-TMY-8 알림 칸에 선생님용 카카오톡 줄이 있다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(
      within(screen.getByTestId('teacher-notify-card')).getByTestId(
        'alimtalk-consent-row'
      )
    ).toHaveTextContent('ROLE_TEACHER');
  });

  test('T-TMY-5 개발 설명·계약 문구가 화면에 나오지 않는다', () => {
    const { container } = render(<TeacherMyPage memberName="김선생" />);
    const text = container.textContent ?? '';
    for (const banned of [
      '서버가 확인',
      '계약',
      '필드',
      '숫자를 만들지',
      '/invite',
    ]) {
      expect(text).not.toContain(banned);
    }
  });
});

describe('TeacherMyPage 로그인 줄', () => {
  test('계정 이메일을 보이고 가림 속성을 단다', () => {
    render(
      <SessionProviderContext.Provider
        value={{ member: { email: 'teacher@example.com' } } as never}
      >
        <TeacherMyPage memberName="김선생" />
      </SessionProviderContext.Provider>
    );

    const email = within(screen.getByTestId('teacher-login-row')).getByText(
      'teacher@example.com'
    );
    expect(email).toHaveAttribute('data-clarity-mask', 'true');
  });
});

describe('TeacherMyPage 내 수업 수', () => {
  test('학생이 셋인 수업 하나는 1개로 센다', () => {
    roomMocks.oneRoom = true;
    render(<TeacherMyPage memberName="김선생" />);
    expect(screen.getByTestId('teacher-room-count')).toHaveTextContent(
      '1개 · 학생 3명'
    );
    roomMocks.oneRoom = false;
  });
});
