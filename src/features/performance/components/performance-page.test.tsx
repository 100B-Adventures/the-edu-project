import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PerformancePage } from './performance-page';

const periods = {
  week: { pagesWritten: 7, revisions: 3, reviews: 2, exp: 41, blankSolves: 4 },
  month: {
    pagesWritten: 29,
    revisions: 11,
    reviews: 8,
    exp: 166,
    blankSolves: 9,
  },
  total: {
    pagesWritten: 84,
    revisions: 31,
    reviews: 22,
    exp: 507,
    blankSolves: 17,
  },
  weeklyPages: [{ weekStart: '2026-11-23', pages: 7 }],
  weeklyKinds: [
    {
      weekStart: '2026-11-16',
      pages: 2,
      blankSolves: 1,
      reviews: 0,
      reflectionLine: '지난주 한 줄',
      photoUrls: ['https://img.test/note-1.png', 'https://img.test/note-2.png'],
    },
    {
      weekStart: '2026-11-23',
      pages: 7,
      blankSolves: 4,
      reviews: 2,
      reflectionLine: null,
      photoUrls: [],
    },
  ],
  level: {
    level: 3,
    exp: 250,
    expToNextLevel: 50,
    progressPercent: 50,
    currentLevelExp: 50,
    expPerLevel: 100,
  },
  program: { startedOn: '2026-11-01', dayNo: 26, totalDays: 58 },
  activeExpScope: 'MVPH_LEDGER',
};

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useAppPolicyQuery: () => ({
    data: { scoreTable: { solutionReviseExp: 2 } },
  }),
  useGrowthPeriodsQuery: () => ({
    data: periods,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useReceivedMessagesQuery: () => ({
    data: [
      {
        id: 9,
        roomId: 1,
        templateCode: 'CUSTOM',
        body: '그림부터 그린 점이 좋았어요.',
        regDate: '2026-11-25T20:30:00',
      },
    ],
  }),
}));

vi.mock('@/features/dashboard/hooks/use-retrospect-query', () => ({
  useWeeklyRetrospectQuery: () => ({
    data: {
      weekOf: '2026-11-23',
      weekEnd: '2026-11-29',
      aiSummary: '이번 주는 그림부터 그리니 풀렸어요.',
      retrospects: [
        {
          id: 1,
          reflectDate: '2026-11-25',
          mood: 'TIRED',
          content: '막막했다',
          aiSummary: '괜찮아요',
        },
        {
          id: 2,
          reflectDate: '2026-11-24',
          mood: 'FOCUSED',
          content: '뿌듯하다',
        },
      ],
    },
  }),
}));

const renderPage = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PerformancePage />
    </QueryClientProvider>
  );
};

describe('PerformancePage 서버 성과값 계약', () => {
  it('T-PERF-1 기간 탭과 EXP 정책을 서버 응답 값으로 교체한다', async () => {
    const user = userEvent.setup();
    renderPage();

    const k4 = within(screen.getByTestId('perf-k4'));
    expect(k4.getByText('115')).toBeVisible();
    expect(k4.getByText('쓴 84쪽 · 고친 31번')).toBeVisible();
    expect(k4.getByText('17문제')).toBeVisible();
    expect(k4.getByText('Lv.3')).toBeVisible();
    expect(k4.getByText('50 / 100 EXP')).toBeVisible();
    expect(k4.getByText('이번 주 +10')).toBeVisible();

    await user.click(screen.getByRole('tab', { name: '월간' }));

    const month = within(screen.getByTestId('perf-k4'));
    expect(month.getByText('115')).toBeVisible();
    expect(month.getByText('이번 달 +40')).toBeVisible();
    expect(month.getByText('이번 달 +9')).toBeVisible();
    expect(month.queryByText('이번 주 +10')).not.toBeInTheDocument();
  });

  it('T-PERF-2 전체 성과에 기간 장부와 다른 활동 기준을 명시한다', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: '전체' }));

    expect(
      within(screen.getByTestId('perf-k4')).getAllByText('11/1부터')[0]
    ).toBeVisible();
    expect(screen.getByText(/오독공 활동 기준/)).toBeVisible();
  });

  it('T-PERF-3 개념 지도 보기는 키워드 맵(FR-50) 화면으로 이어진다', () => {
    renderPage();

    expect(
      screen.getByRole('link', { name: '개념 지도 보기' })
    ).toHaveAttribute('href', '/learning/keyword-map');
  });

  it('T-PERF-4 시안 배치: 폭 295·1024 이상 4열(미만 2열)·기간 탭은 제목 옆', () => {
    renderPage();

    expect(screen.getByTestId('performance-page').className).toContain(
      'max-w-295'
    );
    expect(screen.getByTestId('perf-k4').className).toContain(
      'shell:grid-cols-4'
    );
    expect(screen.getByTestId('perf-k4').className).toContain('grid-cols-2');
    expect(
      screen.getByRole('heading', { name: '내 성과', level: 1 })
    ).toBeVisible();
    expect(screen.getByRole('tab', { name: '주간' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('T-PERF-5 회고: 요약 카드 → 하루 카드, 막막했던 날 칩이 지친 날만 남긴다', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      screen.getByRole('heading', {
        name: '이번 주 회고 · 11월 23일 ~ 11월 29일',
      })
    ).toBeVisible();
    expect(screen.getByTestId('perf-retro-summary')).toHaveTextContent(
      '그림부터 그리니'
    );
    expect(screen.getAllByTestId('perf-retro-card')).toHaveLength(2);
    expect(screen.getByRole('button', { name: '선생님 편지' })).toBeVisible();
    expect(screen.getByTestId('perf-teacher-letter')).toHaveTextContent(
      '그림부터 그린 점이 좋았어요.'
    );

    await user.click(screen.getByRole('button', { name: '막막했던 날' }));

    expect(screen.getAllByTestId('perf-retro-card')).toHaveLength(1);
    expect(screen.getByText('막막했다')).toBeVisible();
  });

  it('T-PERF-6 쌓기 막대는 개념노트·풀이·회독 세 칸을 주마다 쌓고 합계를 위에 보인다', () => {
    renderPage();

    const bars = screen.getAllByTestId('perf-bar');
    expect(bars).toHaveLength(2);
    expect(within(bars[1]!).getByText('13')).toBeVisible();
    expect(within(bars[1]!).getByText('5주')).toBeVisible();
    expect(bars[1]!.querySelectorAll('i')).toHaveLength(3);
  });

  it('T-PERF-7 기간 부제는 시작일에서 센 N일째, 레벨 칸은 진행 막대, 주마다 묶어 보기는 활동 있는 주만', () => {
    renderPage();

    expect(screen.getByTestId('perf-subtitle')).toHaveTextContent(
      '오독공 58일 · 26일째 · 11/1 시작'
    );
    expect(
      screen.getByRole('progressbar', { name: '다음 레벨까지' })
    ).toHaveAttribute('aria-valuenow', '50');
    const rows = screen.getAllByTestId('perf-week-row');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('지난주 한 줄');
    expect(within(rows[1]!).getAllByRole('img')).toHaveLength(2);
    expect(rows[1]).toHaveTextContent('선생님 한마디');
  });

  it('T-PERF-8 카드별 AI 한마디는 값이 있는 카드에만 보인다', () => {
    renderPage();

    expect(screen.getAllByTestId('perf-retro-ai')).toHaveLength(1);
    expect(screen.getByTestId('perf-retro-ai')).toHaveTextContent('괜찮아요');
  });
});
