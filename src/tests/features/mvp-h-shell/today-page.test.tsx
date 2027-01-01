import { StrictMode } from 'react';

import { TodayPage } from '@/features/today/components/today-page';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OVERVIEW, renderWithQuery } from '../mvp-h-slice1/helpers';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  updateTodo: vi.fn(),
  side: vi.fn(() => ({ data: null as unknown })),
  tutorialPaused: false,
  member: null as { id: number; role: string } | null,
}));

// 받은 요청·레벨 결과 칸의 동작은 따로 시험한다. 회원이 없으면 두 칸은 아무것도 부르지 않는다.
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: mocks.member }),
}));
vi.mock('@/shared/api', () => ({
  api: { private: { get: mocks.get } },
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useTodayReceivedQuery: () => ({
    data: [
      {
        id: 'PIN:UNIT_NOTE_PAGE:812:v3',
        kind: 'PIN_NOTE',
        title: '이차함수 개념노트',
        photo: {
          url: 'https://cdn.test/note-812.png',
          alt: '이차함수 개념노트',
        },
        from: { kind: 'TEACHER', name: '김선생', avatarUrl: null },
        pinCount: 2,
        excerpt: null,
        link: {
          type: 'NOTE_VIEW',
          params: { nodeId: 31, pageId: 812, versionNo: 3 },
        },
      },
      {
        id: 'MESSAGE:1',
        kind: 'TEACHER_MESSAGE',
        title: '선생님이 보낸 다음 할 일',
        photo: null,
        from: { kind: 'TEACHER', name: '선생님', avatarUrl: null },
        pinCount: null,
        excerpt: null,
        link: { type: 'ROOM_NOTE', params: { roomId: 7 } },
      },
    ],
  }),
  useTodayTasksQuery: () => ({ data: null }),
  useTodaySideQuery: () => mocks.side(),
}));
vi.mock('@/features/dashboard/hooks', () => ({
  useStudentTodosQuery: () => ({
    data: { items: [], totalCount: 0, doneCount: 0 },
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  }),
  useUpdateTodo: () => ({ mutate: mocks.updateTodo }),
}));
vi.mock('@/features/dashboard/hooks/use-wrong-answer-query', () => ({
  useDailyProblemsQuery: () => ({ data: { items: [] } }),
}));
vi.mock('@/features/dashboard/components/student/weekly-retro-card', () => ({
  WeeklyRetroCard: () => <div data-testid="weekly-retro" />,
}));
vi.mock('@/features/schedule/components/week-list', () => ({
  WeekList: () => <div>이번 주 시간표 화면</div>,
}));
vi.mock('@/features/schedule/components/year-schedule', () => ({
  YearSchedule: () => <div>연간 일정 화면</div>,
}));
vi.mock('@/features/tutorial/components/tutorial-resume-card', () => ({
  TutorialResumeCard: () =>
    mocks.tutorialPaused ? (
      <section data-testid="tutorial-resume-card" />
    ) : null,
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHSliceEnabled: () => true,
  isTutorialEnabled: () => true,
}));

describe('MVP-H 학습 홈 N회독 개요 조회', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.tutorialPaused = false;
    mocks.member = null;
    mocks.get.mockImplementation((url: string) =>
      url === '/student/schedule'
        ? Promise.resolve({
            blocks: [],
            defaultScope: { kind: 'TODAY', until: '2026-11-26' },
          })
        : Promise.resolve(OVERVIEW)
    );
  });

  it('N8 학생 회원의 홈은 받은 요청을 조회하고, 조회가 실패해도 나머지가 그려진다', async () => {
    mocks.member = { id: 1, role: 'ROLE_STUDENT' };
    mocks.get.mockImplementation((url: string) =>
      url === '/student/join-requests/received'
        ? Promise.reject(new Error('500'))
        : url === '/student/schedule'
          ? Promise.resolve({
              blocks: [],
              defaultScope: { kind: 'TODAY', until: '2026-11-26' },
            })
          : Promise.resolve(OVERVIEW)
    );

    renderWithQuery(<TodayPage />);

    expect(
      await screen.findByText('받은 요청을 불러오지 못했어요')
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: '내 학습' })).toBeVisible();
    expect(screen.getByText('선생님이 보낸 다음 할 일')).toBeVisible();
    expect(screen.getByRole('tab', { name: '이번 주' })).toBeVisible();
    expect(screen.getByTestId('weekly-retro')).toBeVisible();
  });

  it('T-DPQ-FE-1 StrictMode 재실행에도 overview 네트워크 호출은 한 번만 한다', async () => {
    renderWithQuery(
      <StrictMode>
        <TodayPage />
      </StrictMode>
    );

    expect(
      await screen.findByText('오늘 다시 볼 문제 3개')
    ).toBeInTheDocument();
    await waitFor(() => {
      const overviewCalls = mocks.get.mock.calls.filter(
        ([url]) => url === '/student/review/overview'
      );
      expect(overviewCalls).toHaveLength(1);
    });
  });

  it('T-SHL-C3 오늘 주소 안에서 이번 주와 연간 탭이 실제 화면을 바꾼다', async () => {
    const user = userEvent.setup();
    renderWithQuery(<TodayPage />);

    const week = screen.getByRole('tab', { name: '이번 주' });
    expect(week).toBeVisible();
    expect(week).toHaveClass('min-h-touch-min');
    await user.click(week);
    expect(screen.getByText('이번 주 시간표 화면')).toBeVisible();
    // D7-02: 탭은 가운데 영역만 바꾼다. 받은 것·회고는 이번 주에도 남는다.
    expect(screen.getByText('선생님이 보낸 다음 할 일')).toBeVisible();
    expect(screen.getByTestId('weekly-retro')).toBeVisible();
    await user.click(screen.getByRole('tab', { name: '연간' }));
    expect(screen.getByText('연간 일정 화면')).toBeVisible();
    expect(screen.getByText('선생님이 보낸 다음 할 일')).toBeVisible();
    expect(screen.getByTestId('weekly-retro')).toBeVisible();
  });

  it('T-SCH-5 서버 기본 범위가 WEEK면 이번 주 탭을 첫 화면으로 연다', async () => {
    mocks.get.mockImplementation((url: string) =>
      url === '/student/schedule'
        ? Promise.resolve({
            blocks: [],
            defaultScope: { kind: 'WEEK', until: '2026-11-29' },
          })
        : Promise.resolve(OVERVIEW)
    );

    renderWithQuery(<TodayPage />);

    expect(await screen.findByText('이번 주 시간표 화면')).toBeVisible();
    expect(screen.getByRole('tab', { name: '이번 주' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });
  it('T-SCH-5b 서버 기본 범위가 늦게 와도 학생이 먼저 고른 이번 주 탭을 오늘로 되돌리지 않는다', async () => {
    // 일정 조회는 보류해 두었다가 학생이 탭을 누른 뒤에 전부 푼다(기본 탭 조회와 이번 주 조회가 같은 주소를 쓴다).
    const pending: Array<(v: unknown) => void> = [];
    mocks.get.mockImplementation((url: string) =>
      url === '/student/schedule'
        ? new Promise((resolve) => {
            pending.push(resolve);
          })
        : Promise.resolve(OVERVIEW)
    );
    const user = userEvent.setup();
    renderWithQuery(<TodayPage />);

    await user.click(screen.getByRole('tab', { name: '이번 주' }));
    expect(screen.getByText('이번 주 시간표 화면')).toBeVisible();
    expect(pending.length).toBeGreaterThan(0);
    await act(async () => {
      for (const resolve of pending) {
        resolve({
          blocks: [],
          defaultScope: { kind: 'TODAY', until: '2026-11-26' },
        });
      }
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByRole('tab', { name: '이번 주' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('이번 주 시간표 화면')).toBeVisible();
  });

  it('T-SHL-C38 단계 배지는 서버 stageChip 값이 있을 때만 제목 옆에 나오고 없으면 숨는다', () => {
    const { unmount } = renderWithQuery(<TodayPage />);
    expect(screen.queryByTestId('stage-chip')).not.toBeInTheDocument();
    unmount();
    mocks.side.mockReturnValue({
      data: { stageChip: { label: '3등급 정체 단계', tone: 'BRAND' } },
    });
    renderWithQuery(<TodayPage />);
    expect(screen.getByTestId('stage-chip')).toHaveTextContent(
      '3등급 정체 단계'
    );
    mocks.side.mockReturnValue({ data: null });
  });

  it('T-SHL-OFF1 끊긴 동안에만 화면을 닫지 말라고 안내하고, 회고가 기기에 저장된다고 말하지 않는다', () => {
    const onLine = vi.spyOn(window.navigator, 'onLine', 'get');
    try {
      onLine.mockReturnValue(true);
      renderWithQuery(<TodayPage />);
      expect(
        screen.queryByTestId('today-offline-band')
      ).not.toBeInTheDocument();

      onLine.mockReturnValue(false);
      act(() => void window.dispatchEvent(new Event('offline')));
      const band = screen.getByTestId('today-offline-band');
      expect(band).toHaveTextContent(
        '이 화면을 닫지 마세요 · 연결되면 쓰던 회고를 저장할 수 있어요'
      );
      expect(band).not.toHaveTextContent('이 기기에');

      onLine.mockReturnValue(true);
      act(() => void window.dispatchEvent(new Event('online')));
      expect(
        screen.queryByTestId('today-offline-band')
      ).not.toBeInTheDocument();
    } finally {
      onLine.mockRestore();
    }
  });

  it('T-DR03 내 학습 본문에 공통 제목(h1 내 학습)이 하나 있다', () => {
    renderWithQuery(<TodayPage />);

    const titles = screen.getAllByRole('heading', { level: 1 });
    expect(titles).toHaveLength(1);
    expect(titles[0]).toHaveTextContent('내 학습');
    expect(titles[0]).toHaveClass('font-odok-heavy');
  });

  it('T-DR01 본문 칸과 오른쪽 칸(회고)을 두 칸 격자로 나눈다', () => {
    renderWithQuery(<TodayPage />);

    const page = screen.getByTestId('today-page');
    expect(page).toHaveClass(
      'grid',
      'items-start',
      'shell:grid-cols-[minmax(0,1fr)_var(--spacing-odok-aside)]',
      'odok-wide:grid-cols-[minmax(0,1fr)_var(--spacing-odok-aside-wide)]'
    );
    expect(screen.getByRole('complementary')).toContainElement(
      screen.getByTestId('weekly-retro')
    );
  });

  it('T-DR04 일반 상태에는 튜토리얼 재개 카드가 나타나지 않는다', () => {
    renderWithQuery(<TodayPage />);

    expect(
      screen.queryByTestId('tutorial-resume-card')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: '받은 것' })).toBeVisible();
    expect(screen.getByRole('tablist', { name: '학습 기간' })).toBeVisible();
  });

  it('T-DR05 접어 둔 튜토리얼은 받은 것보다 앞에서 재개 카드를 다시 보여 준다', () => {
    mocks.tutorialPaused = true;
    renderWithQuery(<TodayPage />);

    const card = screen.getByTestId('tutorial-resume-card');
    const received = screen.getByRole('region', { name: '받은 것' });
    expect(card).toBeVisible();
    expect(
      card.compareDocumentPosition(received) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('T-DR02 받은 것은 가로 흐름 카드 칸이고 카드는 1:1.05 비율 모서리 16px 토큰이다', () => {
    renderWithQuery(<TodayPage />);

    const region = screen.getByRole('region', { name: '받은 것' });
    const card = region.querySelector('li');
    expect(region).toHaveTextContent('선생님이 보낸 다음 할 일');
    expect(card).toHaveClass('aspect-odok-recv', 'rounded-section');
    expect(region.querySelector('ul')).toHaveClass(
      'grid-flow-col',
      'gap-odok-recv-gap',
      'overflow-x-auto'
    );
  });

  it('T-DR02b #1 받은 것 사진 카드는 핀 알약·보낸 이를 담고 노트 보기(note.view)로 연결되며, 사진 없는 카드는 글로 그려진다', () => {
    renderWithQuery(<TodayPage />);

    const cards = screen
      .getByRole('region', { name: '받은 것' })
      .querySelectorAll('li');
    const [photoCard, textCard] = Array.from(cards);
    expect(photoCard).toHaveAttribute('data-photo', 'yes');
    expect(photoCard?.querySelector('a')).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/31?pageId=812'
    );
    expect(photoCard).toHaveTextContent('핀 2');
    expect(photoCard).toHaveTextContent('김선생');
    expect(textCard).toHaveAttribute('data-photo', 'none');
    expect(textCard?.querySelector('a')).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/study-rooms\/\d+$|\/note$/)
    );
    expect(screen.getByRole('link', { name: '전체 보기' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes'
    );
  });
});
