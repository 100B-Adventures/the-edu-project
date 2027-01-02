import { lessonPathOf } from '@/features/invite/lib/lesson-path';
import { StudyRoomsQueryKey } from '@/features/study-rooms/api/room.query.keys';
import { StudentTeacherInviteCard } from '@/features/teacher-invite/components/student-teacher-invite-card';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentMyPage } from './student-my-page';

// 승인 시안 3.1.12 me.html: 이메일 줄(Y1)과 선생님 연결 칸(Y2·Y3).
const mocks = vi.hoisted(() => ({
  email: 'student@example.test',
  state: vi.fn(),
  issue: vi.fn(),
  revoke: vi.fn(),
  rooms: [] as { id: number; name: string }[],
  toast: vi.fn(),
  write: vi.fn(),
  setAlarm: vi.fn(),
}));
vi.mock('@/entities/teacher-invite', () => ({
  teacherInviteRepository: {
    state: mocks.state,
    issue: mocks.issue,
    revoke: mocks.revoke,
    snooze: vi.fn(),
  },
}));
vi.mock('@/features/study-rooms/hooks', () => ({
  useStudentStudyRoomsQuery: () => ({
    data: mocks.rooms,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useOfficeSummaryQuery: (id: number) => ({
    data: { teacherName: id === 7 ? '김도윤' : '박서준' },
  }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));
vi.mock('@/shared/lib/analytics', () => ({
  trackTeacherInviteBannerImpression: vi.fn(),
  trackTeacherInviteIssueSuccess: vi.fn(),
  trackTeacherInviteSnooze: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/mypage/common/hooks/student/use-basic-info', () => ({
  useStudentBasicInfo: () => ({
    isLoading: false,
    data: {
      name: '한서연',
      email: mocks.email,
      profileImageUrl: null,
      schoolLevel: 'HIGH',
      currentGrade: 2,
    },
  }),
  useUpdateStudentBasicInfo: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/features/settings/hooks/use-notification', () => ({
  useNotificationSettings: () => ({ data: [] }),
  useUpdateNotificationSetting: () => ({ mutate: mocks.setAlarm }),
}));
vi.mock('@/features/alimtalk-consent/components/alimtalk-consent-row', () => ({
  AlimtalkConsentRow: () => null,
}));
vi.mock('@/features/mypage/account-finance', () => ({
  CourseOrderReceiptPanel: () => null,
}));
vi.mock('./student-account-exit', () => ({ StudentAccountExit: () => null }));
vi.mock('./student-guardian-connection', () => ({
  StudentGuardianConnection: () => null,
}));
vi.mock('./student-owned-products', () => ({
  StudentOwnedProducts: () => null,
}));
vi.mock('./student-point-balance', () => ({ StudentPointBalance: () => null }));
vi.mock('./student-school-grade-row', () => ({
  StudentSchoolGradeRow: () => null,
  formatStudentGrade: () => '고2',
}));
vi.mock('@/layout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const LINK = 'https://example.test/invite/sample-2c9d';
const later = () => new Date(Date.now() + 86_400_000).toISOString();
const client = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
const open = (extra?: React.ReactNode) =>
  render(
    <QueryClientProvider client={client()}>
      <StudentMyPage />
      {extra}
    </QueryClientProvider>
  );
const section = () =>
  within(screen.getByTestId('student-teacher-link-section'));
const make = async () =>
  fireEvent.click(
    await section().findByRole('button', { name: '초대 링크 만들기' })
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.email = 'student@example.test';
  mocks.rooms = [];
  mocks.state.mockResolvedValue({ mode: 'VISIBLE' });
  mocks.issue.mockResolvedValue({ inviteUrl: LINK, expiresAt: later() });
  mocks.revoke.mockResolvedValue(undefined);
  mocks.write.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: mocks.write },
  });
});

describe('Y1 이메일 줄', () => {
  const copy = () =>
    fireEvent.click(screen.getByRole('button', { name: '복사' }));

  it('ME-01 이메일은 한 번만 보이고 복사하면 알린다', async () => {
    open();
    const email = screen.getByText('student@example.test');
    expect(email).toHaveAttribute('data-clarity-mask', 'true');
    expect(
      screen.getByText('선생님이 이메일로 초대할 때 알려 주세요.')
    ).toBeVisible();
    copy();

    await vi.waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        '이메일을 복사했어요. 선생님에게 보내 주세요',
        { plain: true }
      )
    );
    expect(mocks.write).toHaveBeenCalledWith('student@example.test');
  });

  it('ME-01 거절: 복사가 막히면 직접 고르라고 알린다', async () => {
    mocks.write.mockRejectedValue(new Error('denied'));
    open();
    copy();

    await vi.waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        '복사하지 못했어요. 글자를 길게 눌러 복사해 주세요',
        { plain: true }
      )
    );
  });

  it('ME-01 거절: 이메일이 비었으면 줄과 복사 단추가 없다', () => {
    mocks.email = '';
    open();

    expect(screen.queryByRole('button', { name: '복사' })).toBeNull();
    expect(screen.queryByText('이메일')).toBeNull();
  });
});

describe('Y2·Y3 선생님 연결 칸', () => {
  it('ME-02 링크를 만들고 복사한 뒤 취소한다', async () => {
    open();
    await make();

    expect(await section().findByText(LINK)).toHaveAttribute(
      'data-clarity-mask',
      'true'
    );
    expect(
      section().getByText(
        '14일 동안 선생님 한 명만 쓸 수 있어요. 선생님이 수락하면 연결돼요.'
      )
    ).toBeVisible();
    fireEvent.click(section().getByRole('button', { name: '링크 복사' }));
    await vi.waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        '링크를 복사했어요. 선생님에게 보내 주세요',
        { plain: true }
      )
    );
    fireEvent.click(section().getByRole('button', { name: '링크 취소하기' }));

    expect(
      await section().findByRole('button', { name: '초대 링크 만들기' })
    ).toBeVisible();
    expect(section().queryByText(LINK)).toBeNull();
    expect(mocks.toast).toHaveBeenCalledWith(
      '링크를 취소했어요. 보낸 링크는 이제 열리지 않아요',
      { plain: true }
    );
  });

  it('ME-02 14일이 지난 링크는 보이지 않고 다시 만들게 한다', async () => {
    mocks.issue.mockResolvedValue({
      inviteUrl: LINK,
      expiresAt: '2020-01-01T00:00:00Z',
    });
    open();
    await make();

    expect(
      await section().findByText('만든 링크의 14일이 지났어요.')
    ).toBeVisible();
    expect(section().queryByText(LINK)).toBeNull();
  });

  it('ME-03 연결된 수업마다 선생님, 수업, 수업 열기를 보이고 만들기는 없다', async () => {
    mocks.state.mockResolvedValue({ mode: 'CONNECTED' });
    mocks.rooms = [
      { id: 7, name: '고2 대수 화목반' },
      { id: 8, name: '고2 기하 토요반' },
    ];
    open();

    const links = await section().findAllByRole('link', { name: '수업 열기' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      lessonPathOf(7),
      lessonPathOf(8),
    ]);
    expect(section().getByText('김도윤 선생님')).toBeVisible();
    expect(section().getByText('박서준 선생님')).toBeVisible();
    expect(
      section().queryByRole('button', { name: '초대 링크 만들기' })
    ).toBeNull();
  });

  it('ME-04 상태 조회에 실패하면 다시 불러온다', async () => {
    mocks.state.mockRejectedValueOnce(new Error('down'));
    open();

    fireEvent.click(
      await section().findByRole('button', { name: '다시 불러오기' })
    );
    expect(
      await section().findByRole('button', { name: '초대 링크 만들기' })
    ).toBeVisible();
  });

  it('ME-05 만들기가 이미 연결됨으로 거절되면 상태를 다시 읽는다', async () => {
    mocks.issue.mockImplementation(() => {
      mocks.state.mockResolvedValue({ mode: 'CONNECTED' });
      mocks.rooms = [{ id: 7, name: '고2 대수 화목반' }];
      return Promise.reject({
        isAxiosError: true,
        response: { data: { code: 'STUDENT_ALREADY_CONNECTED' } },
      });
    });
    open();
    await make();

    expect(
      await section().findByRole('link', { name: '수업 열기' })
    ).toBeVisible();
  });

  it('ME-05 거절: 다른 실패는 다시 누르라고 알린다', async () => {
    mocks.issue.mockRejectedValue(new Error('down'));
    open();
    await make();

    expect(await section().findByRole('alert')).toHaveTextContent(
      '초대 링크를 만들지 못했어요. 다시 눌러 주세요.'
    );
  });

  it('ME-06 마이페이지에서 만들고 취소한 링크가 다른 카드에도 같다', async () => {
    open(<StudentTeacherInviteCard />);
    const card = () =>
      within(screen.getByTestId('student-teacher-invite-card'));
    await make();

    expect(await card().findByText(LINK)).toBeVisible();
    fireEvent.click(card().getByRole('button', { name: '링크 취소하기' }));
    expect(
      await section().findByRole('button', { name: '초대 링크 만들기' })
    ).toBeVisible();
  });
});

describe('학생 홈과 선생님 연결 화면의 카드', () => {
  it('ME-08 연결된 학생에게는 선생님, 수업, 수업 열기를 보인다', async () => {
    mocks.state.mockResolvedValue({ mode: 'CONNECTED' });
    mocks.rooms = [{ id: 7, name: '고2 대수 화목반' }];
    render(
      <QueryClientProvider client={client()}>
        <StudentTeacherInviteCard />
      </QueryClientProvider>
    );

    const card = within(
      await screen.findByTestId('student-teacher-invite-connected')
    );
    expect(card.getByText('김도윤 선생님')).toBeVisible();
    expect(card.getByText('고2 대수 화목반')).toBeVisible();
    expect(card.getByRole('link', { name: '수업 열기' })).toBeVisible();
  });
});

describe('칸의 순서', () => {
  it('ME-07 사람, 선생님 연결, 알림, 그 뒤에 시안에 없는 줄', () => {
    open();

    const ids = [
      'student-profile-summary',
      'student-teacher-link-section',
      'student-notification-settings',
      'student-account-information',
      'student-public-settings',
    ];
    const nodes = ids.map((id) => screen.getByTestId(id));
    nodes.slice(1).forEach((node, index) => {
      expect(
        nodes[index]!.compareDocumentPosition(node) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });
  });
});

describe('알림 칸', () => {
  it('ME-09 거절: 아직 보내지 않는 "오늘 할 일"은 꺼진 채 누를 수 없고 이유를 읽어 준다', () => {
    open();

    const today = screen.getByRole('switch', { name: '오늘 할 일 꺼짐' });
    expect(today).toBeDisabled();
    expect(today).toHaveAccessibleDescription('준비 중이에요');
    fireEvent.click(today);
    expect(mocks.setAlarm).not.toHaveBeenCalled();
    expect(
      screen.getByRole('switch', { name: /선생님 핀/ })
    ).not.toBeDisabled();
  });

  it('ME-10 카카오톡 줄 아래 구분선은 한 겹이다', () => {
    open();

    // 다음 줄이 위쪽 선을 가지므로 카카오톡 줄을 감싼 칸은 아래 선을 두지 않는다.
    expect(
      screen
        .getByTestId('student-notification-settings')
        .querySelector('.border-b')
    ).toBeNull();
  });
});

// 앱 기본값처럼 창 복귀 자동 조회를 끈 클라이언트.
const appClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
const openWith = (queryClient: QueryClient) =>
  render(
    <QueryClientProvider client={queryClient}>
      <StudentMyPage />
    </QueryClientProvider>
  );
const comeBack = () =>
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
const connect = () => {
  mocks.rooms = [{ id: 7, name: '고2 대수 화목반' }];
  mocks.state.mockResolvedValue({ mode: 'CONNECTED' });
};
const cancel = () =>
  fireEvent.click(section().getByRole('button', { name: '링크 취소하기' }));

describe('링크와 서버 상태 맞추기', () => {
  it('ME-11 거절: 취소하는 사이 연결됐으면 취소 알림 대신 연결된 모습을 보인다', async () => {
    mocks.revoke.mockImplementation(async () => connect());
    const queryClient = appClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    openWith(queryClient);
    await make();
    await section().findByText(LINK);
    cancel();

    expect(
      await section().findByRole('link', { name: '수업 열기' })
    ).toBeVisible();
    expect(mocks.toast).toHaveBeenCalledWith('선생님이 이미 연결됐어요', {
      plain: true,
    });
    expect(mocks.toast).not.toHaveBeenCalledWith(
      '링크를 취소했어요. 보낸 링크는 이제 열리지 않아요',
      { plain: true }
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: StudyRoomsQueryKey.studentList,
    });
  });

  it('ME-12 만들기가 이미 연결됨으로 거절되면 수업 목록도 다시 읽는다', async () => {
    mocks.issue.mockRejectedValue({
      isAxiosError: true,
      response: { data: { code: 'STUDENT_ALREADY_CONNECTED' } },
    });
    const queryClient = appClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    openWith(queryClient);
    await make();

    await vi.waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: StudyRoomsQueryKey.studentList,
      })
    );
  });

  it('ME-13 창으로 돌아왔을 때 수락됐으면 옛 링크를 버린다', async () => {
    openWith(appClient());
    await make();
    await section().findByText(LINK);
    connect();
    comeBack();

    expect(
      await section().findByRole('link', { name: '수업 열기' })
    ).toBeVisible();
    mocks.state.mockResolvedValue({ mode: 'VISIBLE' });
    comeBack();
    expect(
      await section().findByRole('button', { name: '초대 링크 만들기' })
    ).toBeVisible();
    expect(section().queryByText(LINK)).toBeNull();
  });

  it('ME-14 만들면 링크 칸에, 취소하면 만들기 단추에 초점이 가고 결과를 읽어 준다', async () => {
    openWith(appClient());
    await make();

    const url = await section().findByTestId('teacher-invite-url');
    await vi.waitFor(() => expect(url.parentElement).toHaveFocus());
    expect(section().getByText('초대 링크를 만들었어요')).toHaveAttribute(
      'role',
      'status'
    );
    cancel();
    await vi.waitFor(() =>
      expect(
        section().getByRole('button', { name: '초대 링크 만들기' })
      ).toHaveFocus()
    );
  });

  it.each([true, false])(
    'ME-15 카드(compact=%s)도 상태 조회에 실패하면 다시 불러온다',
    async (compact) => {
      mocks.state.mockRejectedValueOnce(new Error('down'));
      render(
        <QueryClientProvider client={appClient()}>
          <StudentTeacherInviteCard compact={compact} />
        </QueryClientProvider>
      );

      fireEvent.click(
        await screen.findByRole('button', { name: '다시 불러오기' })
      );
      expect(
        await screen.findByRole('button', { name: '초대 링크 만들기' })
      ).toBeVisible();
    }
  );
});
