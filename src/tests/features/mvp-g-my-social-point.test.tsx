import { studentKeys } from '@/entities/student';
import { StudentBottomNavigation } from '@/features/dashboard/components/student/student-bottom-navigation';
import { StudentMyPage } from '@/features/mypage/student/components/student-my-page';
import { PointWalletClient } from '@/features/point/components/point-wallet-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pathname: '/mypage',
  basicInfo: vi.fn(),
  updateBasicInfo: vi.fn(),
  report: vi.fn(),
  rooms: vi.fn(),
  notes: vi.fn(),
  notifications: vi.fn(),
  updateNotification: vi.fn(),
  connections: vi.fn(),
  slice3Resource: vi.fn(),
  wallet: vi.fn(),
  solutionCost: vi.fn(),
}));

// 카카오톡 줄은 자기 시험(alimtalk-consent-row.test.tsx)이 본다. 이 파일은 QueryClient 없이 그린다.
vi.mock('@/features/alimtalk-consent/components/alimtalk-consent-row', () => ({
  AlimtalkConsentRow: () => null,
}));
// 선생님 연결 칸도 자기 시험(student-my-page.teacher-link.test.tsx)이 본다.
vi.mock(
  '@/features/mypage/student/components/student-teacher-link-section',
  () => ({ StudentTeacherLinkSection: () => null })
);
vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ logout: vi.fn(), isLoggingOut: false }),
}));

vi.mock('@/features/settings/components/withdraw-dialog', () => ({
  default: () => null,
}));

vi.mock('@/features/mypage/common/hooks/student/use-basic-info', () => ({
  useStudentBasicInfo: mocks.basicInfo,
  useUpdateStudentBasicInfo: () => ({
    mutate: mocks.updateBasicInfo,
    isPending: false,
  }),
}));

vi.mock('@/features/mypage/profile/hooks/student/use-report', () => ({
  useStudentReport: mocks.report,
}));

vi.mock('@/features/mypage/profile/hooks/student/use-study-rooms', () => ({
  useStudentStudyRooms: mocks.rooms,
}));

vi.mock('@/features/mypage/profile/hooks/student/use-teaching-notes', () => ({
  useStudentTeachingNotes: mocks.notes,
}));

vi.mock('@/features/settings/hooks/use-notification', () => ({
  useNotificationSettings: mocks.notifications,
  useUpdateNotificationSetting: () => ({
    mutate: mocks.updateNotification,
    isPending: false,
    variables: undefined,
  }),
}));

vi.mock('@/features/mvp-h-slice3/hooks/use-slice3-resource', () => ({
  useSlice3Resource: mocks.slice3Resource,
}));

vi.mock('@/features/dashboard/connect/hooks/use-connection', () => ({
  useConnectionList: () => mocks.connections(),
}));

vi.mock(
  '@/features/mypage/student/hooks/use-student-guardian-connections',
  () => ({
    useStudentGuardianConnections: () => mocks.connections(),
  })
);

vi.mock('@/features/mypage/account-finance', () => ({
  CourseOrderReceiptPanel: () => (
    <div data-testid="course-order-receipt-panel">결제·영수증</div>
  ),
}));

vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: mocks.wallet,
  useSolutionViewCostQuery: mocks.solutionCost,
}));

vi.mock('@/features/level', () => ({
  LevelBadgeConnected: () => <div data-testid="level-badge" />,
}));

describe('MVP-G 학생 마이와 포인트 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pathname = '/mypage';
    mocks.basicInfo.mockReturnValue({
      data: {
        name: '김서준',
        email: 'student@example.com',
        profileImageUrl: null,
        isProfilePublic: true,
        profilePublicKorean: '공개',
        learningGoal: '이번 주 오답 5개 다시 풀기',
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.report.mockReturnValue({
      data: {
        studyRoomCount: 2,
        questionCount: 3,
        submittedHomeworkCount: 4,
        totalHomeworkCount: 5,
        homeworkCompletionRate: 80,
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.rooms.mockReturnValue({
      data: [
        {
          id: 17,
          name: '고2 수학',
          studentCount: 8,
          qnaCount: 2,
          teachingNoteCount: 6,
          state: 'APPROVED',
        },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.notes.mockReturnValue({
      data: {
        content: [
          {
            id: 29,
            studyRoomId: 17,
            title: '수열 점화식 정리',
            studyRoomName: '고2 수학',
            teacherName: '한지원',
            taughtAt: '2026-08-14T10:00:00',
            visibility: 'PUBLIC',
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.notifications.mockReturnValue({
      data: [
        { category: 'ALL', enabled: true },
        { category: 'PIN_ADDED', enabled: true },
        { category: 'TODAY_TASK', enabled: false },
        { category: 'COMMUNITY_COMMENT', enabled: true },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.wallet.mockReturnValue({
      data: { balance: 120, transactions: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.slice3Resource.mockReturnValue({
      data: {
        program: {
          enrollmentId: 44,
          courseTitle: '오독공 58일 프로그램',
          status: 'ACTIVE',
          currentDay: 7,
          totalDays: 58,
          bufferCoupons: 0,
          coupons: [],
        },
        ebooks: [
          {
            ebookId: 31,
            title: '오답을 내 것으로 만드는 공부법',
            previewChapterCount: 1,
            chapterCount: 8,
          },
        ],
      },
      loading: false,
      error: null,
      reload: vi.fn(),
    });
    mocks.connections.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.solutionCost.mockReturnValue({
      data: { cost: 30, free: false, freeRemaining: 0 },
      isLoading: false,
      isError: false,
    });
  });

  it('학생 마이페이지는 승인된 프로필·계정·알림·공개 구조로 실제 계정 데이터를 표시한다', () => {
    render(<StudentMyPage />);

    expect(screen.getByRole('link', { name: '고치기' })).toHaveAttribute(
      'href',
      '/mypage?tab=profile'
    );
    expect(screen.getByText('김서준')).toBeVisible();
    expect(screen.getByText('이번 주 오답 5개 다시 풀기')).toBeVisible();
    // 시안 3.1.12 me.html: 이메일은 사람 칸에 한 번, 계정 묶음은 학교·결제·보호자 줄이다.
    expect(screen.queryByRole('heading', { name: '계정 정보' })).toBeNull();
    expect(screen.getByRole('heading', { name: '알림' })).toBeVisible();
    expect(screen.getByRole('heading', { name: '공개' })).toBeVisible();
    expect(
      within(screen.getByTestId('student-profile-summary')).getByText(
        'student@example.com'
      )
    ).toBeVisible();
    expect(screen.getAllByText('student@example.com')).toHaveLength(1);
    expect(screen.queryByText('서비스 알림 전체')).not.toBeInTheDocument();
    expect(screen.getByText('핀이 달리면 바로')).toBeVisible();
    expect(screen.queryByText('누적 활동')).not.toBeInTheDocument();
    expect(screen.queryByText('최근 수업노트')).not.toBeInTheDocument();
    expect(screen.queryByText('참여 스터디룸')).not.toBeInTheDocument();
  });

  it('전체 알림이 꺼져 있으면 저장된 종류가 켜짐이어도 꺼짐으로 보인다', () => {
    mocks.notifications.mockReturnValue({
      data: [
        { category: 'ALL', enabled: false },
        { category: 'PIN_ADDED', enabled: true },
        { category: 'TODAY_TASK', enabled: true },
        { category: 'COMMUNITY_COMMENT', enabled: true },
      ],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    render(<StudentMyPage />);

    for (const name of ['선생님 핀', '오늘 할 일', '커뮤니티 댓글']) {
      expect(
        screen.getByRole('switch', { name: `${name} 꺼짐` })
      ).not.toBeChecked();
    }
  });

  it('선생님 핀 설정은 실제 PIN_ADDED 카테고리로 변경한다', async () => {
    const user = userEvent.setup();
    render(<StudentMyPage />);

    await user.click(screen.getByRole('switch', { name: '선생님 핀 켜짐' }));

    expect(mocks.updateNotification).toHaveBeenCalledWith({
      category: 'PIN_ADDED',
      enabled: false,
    });
  });

  it('커뮤니티 댓글은 확정 카테고리로 변경한다', async () => {
    const user = userEvent.setup();
    render(<StudentMyPage />);

    await user.click(
      screen.getByRole('switch', { name: '커뮤니티 댓글 켜짐' })
    );

    expect(mocks.updateNotification).toHaveBeenCalledExactlyOnceWith({
      category: 'COMMUNITY_COMMENT',
      enabled: false,
    });
  });

  it('아직 보내지 않는 오늘 할 일은 눌러도 저장을 요청하지 않는다', async () => {
    const user = userEvent.setup();
    render(<StudentMyPage />);

    await user.click(screen.getByRole('switch', { name: '오늘 할 일 꺼짐' }));

    expect(mocks.updateNotification).not.toHaveBeenCalled();
  });

  it('프로필 공개 토글은 기존 계정 값을 보존해 실제 변경 함수를 호출한다', async () => {
    const user = userEvent.setup();
    render(<StudentMyPage />);

    await user.click(
      screen.getByRole('switch', { name: '내 프로필 공개 켜짐' })
    );

    expect(mocks.updateBasicInfo).toHaveBeenCalledWith({
      name: '김서준',
      isProfilePublic: false,
      learningGoal: '이번 주 오답 5개 다시 풀기',
    });
  });

  it('보호자 연결과 주문 영수증 export를 계정 영역에 연결한다', async () => {
    const user = userEvent.setup();
    render(<StudentMyPage />);

    const account = screen.getByTestId('student-account-information');
    const receipt = within(account).getByTestId('student-receipt-row');
    const guardian = within(account).getByText('연결된 보호자가 없어요.');
    expect(
      receipt.compareDocumentPosition(guardian) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(within(account).getByText('연결된 보호자가 없어요.')).toBeVisible();
    // 시안 day.me: 결제·영수증은 접힌 한 줄로 시작하고, 눌러야 주문 내역이 펼쳐진다.
    expect(
      within(account).queryByTestId('course-order-receipt-panel')
    ).toBeNull();
    await user.click(
      within(receipt).getByRole('button', { name: /결제·영수증/ })
    );
    expect(
      within(account).getByTestId('course-order-receipt-panel')
    ).toBeVisible();
  });

  it('해설 비용을 다시 묻는 동안에는 포인트 부족이 아니라 비용 확인 중으로 보인다', () => {
    mocks.solutionCost.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: true,
      isError: false,
    });
    render(<PointWalletClient />);

    expect(screen.getByRole('button', { name: '비용 확인 중' })).toBeDisabled();
    expect(screen.queryByText('포인트 부족')).toBeNull();
    expect(screen.queryByText('비용 확인 필요')).toBeNull();
  });

  it('오프라인이라 비용을 못 받았으면 포인트 부족이 아니라 비용 확인 후 이용으로 보인다', () => {
    mocks.solutionCost.mockReturnValue({
      data: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
    });
    render(<PointWalletClient />);

    expect(
      screen.getByRole('button', { name: '비용 확인 후 이용' })
    ).toBeDisabled();
    expect(screen.queryByText('포인트 부족')).toBeNull();
  });

  it('포인트 화면은 잔액과 실제 해설 비용을 분리해 표시하고 학습 경로를 연결한다', () => {
    render(<PointWalletClient />);

    const balanceCard = screen.getByLabelText('포인트 잔액');
    expect(balanceCard).toHaveTextContent('120');
    expect(balanceCard).toContainElement(screen.getByTestId('level-badge'));
    expect(screen.getByText('30 포인트')).toBeVisible();
    expect(screen.getByText('해설 1회 열람')).toBeVisible();
    expect(screen.getByText('혼자 다시 풀어 정답')).toBeVisible();
    expect(screen.getByText('오답을 스스로 고치면 적립')).toBeVisible();
    expect(screen.queryByText('가입 보너스')).not.toBeInTheDocument();
    expect(screen.queryByText('자력 정답')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '문제 보러 가기' })
    ).toHaveAttribute('href', '/dashboard/student/wrong-answers');
    expect(screen.getByRole('button', { name: '준비 중' })).toBeDisabled();
  });

  it('포인트가 부족하면 해설 이동 버튼을 비활성화한다', () => {
    mocks.wallet.mockReturnValue({
      data: { balance: 10, transactions: [] },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });

    render(<PointWalletClient />);

    expect(screen.getByRole('button', { name: '포인트 부족' })).toBeDisabled();
  });
});

describe('MVP-G 학생 모바일 내비게이션', () => {
  const renderNavigation = (rooms: Array<{ id: number; name: string }>) => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(studentKeys.dashboard.studyRoomList(), rooms);

    return render(
      <QueryClientProvider client={queryClient}>
        <StudentBottomNavigation />
      </QueryClientProvider>
    );
  };

  it('스터디룸이 없으면 교무실 없이 다섯 화면의 실제 라우트와 현재 화면 상태를 제공한다', () => {
    mocks.pathname = '/dashboard/student/results';
    renderNavigation([]);

    const links = within(
      screen.getByRole('navigation', { name: '학생 모바일 주요 메뉴' })
    ).getAllByRole('link');

    expect(
      links.map((link) => ({
        name: link.getAttribute('aria-label'),
        href: link.getAttribute('href'),
        current: link.getAttribute('aria-current'),
      }))
    ).toEqual([
      { name: '학습', href: '/dashboard/student', current: null },
      {
        name: '성과',
        href: '/dashboard/student/results',
        current: 'page',
      },
      {
        name: '회고',
        href: '/dashboard/student/look-back',
        current: null,
      },
      {
        name: '오답',
        href: '/dashboard/student/wrong-answers',
        current: null,
      },
      { name: '나', href: '/mypage', current: null },
    ]);
  });

  it('스터디룸이 있으면 첫 방 교무실 링크를 포함한 여섯 화면을 제공한다', () => {
    mocks.pathname = '/study-rooms/17/note';
    renderNavigation([
      { id: 17, name: '고2 수학' },
      { id: 29, name: '수능 수학' },
    ]);

    const links = within(
      screen.getByRole('navigation', { name: '학생 모바일 주요 메뉴' })
    ).getAllByRole('link');

    expect(
      links.map((link) => ({
        name: link.getAttribute('aria-label'),
        href: link.getAttribute('href'),
        current: link.getAttribute('aria-current'),
      }))
    ).toEqual([
      { name: '학습', href: '/dashboard/student', current: null },
      {
        name: '교무실',
        href: '/study-rooms/17/note',
        current: 'page',
      },
      {
        name: '성과',
        href: '/dashboard/student/results',
        current: null,
      },
      {
        name: '회고',
        href: '/dashboard/student/look-back',
        current: null,
      },
      {
        name: '오답',
        href: '/dashboard/student/wrong-answers',
        current: null,
      },
      { name: '나', href: '/mypage', current: null },
    ]);
  });
});
