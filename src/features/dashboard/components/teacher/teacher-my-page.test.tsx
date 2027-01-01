import { fireEvent, render, screen, within } from '@testing-library/react';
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
const inviteHooks = vi.hoisted(() => ({ query: vi.fn(), toggle: vi.fn() }));
vi.mock('@/features/study-rooms/hooks/use-invitation-query', () => ({
  useInvitationQuery: (...args: unknown[]) => {
    inviteHooks.query(...args);
    return { data: { enabled: true, token: 'tok-1' }, isPending: false };
  },
}));
vi.mock('@/features/study-rooms/hooks/use-toggle-invitation', () => ({
  useToggleInvitation: (...args: unknown[]) => {
    inviteHooks.toggle(...args);
    return { mutate: vi.fn(), isPending: false };
  },
}));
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

  test('T-TMY-2 목록 카드는 로그인·내 수업·초대 링크·정산 순서이고 수업·학생 수는 목록에서 센다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    const list = screen.getByTestId('teacher-info-list');
    const titles = within(list)
      .getAllByRole('listitem')
      .map((item) => item.querySelector('b')?.textContent);
    expect(titles.slice(0, 4)).toEqual([
      '로그인',
      '내 수업',
      '초대 링크',
      '정산',
    ]);
    expect(screen.getByTestId('teacher-room-count')).toHaveTextContent(
      '3개 · 학생 2명'
    );
    expect(screen.getByTestId('teacher-invite-row')).toHaveTextContent(
      '수업 A · 켜짐'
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
    expect(switches[1]).toBeChecked();
    expect(switches[2]).toBeChecked();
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
    fireEvent.click(switches[1]!);
    expect(notifyMocks.mutate).toHaveBeenCalledWith({
      category: 'TODAY_TASK',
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

  test('T-TMY-4 초대 링크 행은 시안대로 처음엔 접혀 있고, 눌러야 코드·복사·보내기가 펼쳐진다', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(screen.queryByTestId('teacher-invite-code-card')).toBeNull();
    expect(screen.queryByTestId('teacher-weekly-usage-empty')).toBeNull();
    fireEvent.click(screen.getByTestId('teacher-invite-row'));
    expect(screen.getByTestId('teacher-invite-code-card')).toBeVisible();
    expect(screen.getByTestId('teacher-invite-code-copy')).toBeEnabled();
    expect(screen.getByTestId('teacher-invite-code-share')).toBeEnabled();
    expect(screen.getByTestId('teacher-invite-code-value')).toHaveTextContent(
      'tok-1'
    );
    fireEvent.click(screen.getByTestId('teacher-invite-row'));
    expect(screen.queryByTestId('teacher-invite-code-copy')).toBeNull();
  });

  test('N3 마이페이지의 초대 링크는 공통 알림을 그대로 쓴다(ownNotice 를 넘기지 않는다)', () => {
    render(<TeacherMyPage memberName="김선생" />);
    fireEvent.click(screen.getByTestId('teacher-invite-row'));
    const calls = [
      ...inviteHooks.query.mock.calls,
      ...inviteHooks.toggle.mock.calls,
    ];
    expect(inviteHooks.query).toHaveBeenCalled();
    expect(inviteHooks.toggle).toHaveBeenCalled();
    expect(calls.some(([, options]) => options?.ownNotice)).toBe(false);
  });

  test('T-TMY-6 마이페이지 맨 아래에 로그아웃·탈퇴가 있다(시안 t.tmy, A177)', () => {
    render(<TeacherMyPage memberName="김선생" />);
    expect(
      screen.getByRole('button', { name: '로그아웃' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '탈퇴' })).toBeInTheDocument();
  });

  test('T-TMY-7 수업을 불러오는 동안 "수업이 아직 없어요"를 보이지 않는다', () => {
    roomMocks.loading = true;
    render(<TeacherMyPage memberName="김선생" />);
    const row = screen.getByTestId('teacher-invite-row');
    expect(row).toHaveTextContent('불러오는 중이에요');
    expect(screen.queryByText(/수업이 아직 없/)).toBeNull();
    fireEvent.click(row);
    expect(screen.queryByText(/수업이 아직 없/)).toBeNull();
    roomMocks.loading = false;
  });

  test('T-TMY-9 수업 조회가 실패하면 "내 수업" 줄이 알리고 다시 불러온다', () => {
    roomMocks.failed = true;
    render(<TeacherMyPage memberName="김선생" />);
    const row = within(screen.getByTestId('teacher-room-count'));
    expect(row.getByText('수업을 불러오지 못했어요')).toBeVisible();
    fireEvent.click(row.getByRole('button', { name: '다시 불러오기' }));
    expect(roomMocks.refetch).toHaveBeenCalled();
    expect(screen.queryByText(/수업이 아직 없/)).toBeNull();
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
