import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PerformancePage } from './performance-page';

const state = vi.hoisted(() => ({
  program: { startedOn: '2026-10-26', dayNo: 58, totalDays: 58 } as {
    startedOn: string;
    dayNo: number;
    totalDays: number;
  } | null,
  regDate: '2026-12-07T09:00:00',
  getWeekly: vi.fn(),
}));

const block = { pagesWritten: 1, revisions: 0, reviews: 0, exp: 1 };
const item = (id: number, reflectDate: string, mood = 'FOCUSED') => ({
  id,
  reflectDate,
  mood,
  content: `회고 ${id}`,
});
const week = (weekOf: string, retrospects: ReturnType<typeof item>[]) => ({
  weekOf,
  weekEnd: weekOf,
  writtenDays: retrospects.length,
  aiSummary: null,
  aiSummaryStatus: 'STUBBED',
  evidenceTags: [],
  retrospects,
});
const current = [item(100, '2026-12-28', 'TIRED')];
const answer = (weekOf: string) => {
  if (weekOf === '2026-12-21')
    return week(weekOf, [item(90, '2026-12-22'), current[0]!]);
  if (weekOf === '2026-10-26') return week(weekOf, [item(1, '2026-10-27')]);
  return week(weekOf, []);
};

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useAppPolicyQuery: () => ({ data: undefined }),
  useGrowthPeriodsQuery: () => ({
    data: {
      week: { ...block, blankSolves: 0 },
      total: { ...block, blankSolves: 0 },
      weeklyKinds: [],
      program: state.program,
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useReceivedMessagesQuery: () => ({ data: [] }),
}));
vi.mock('@/features/dashboard/hooks/use-retrospect-query', () => ({
  useWeeklyRetrospectQuery: () => ({
    data: {
      weekOf: '2026-12-28',
      weekEnd: '2027-01-03',
      aiSummary: null,
      retrospects: current,
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/entities/retrospect', () => ({
  repository: { getWeekly: (weekOf: string) => state.getWeekly(weekOf) },
  retrospectKeys: {
    weekly: (weekOf?: string) => ['retrospect', 'weekly', weekOf],
  },
}));
vi.mock('@/providers/session', () => ({
  useSession: () => ({ member: { regDate: state.regDate } }),
}));

const openTotal = async () => {
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PerformancePage />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole('tab', { name: '전체' }));
  return user;
};
const retro = () => within(screen.getByTestId('perf-retro'));
const cards = () => screen.queryAllByTestId('perf-retro-card');

describe('내 성과 전체 탭 회고 (perf.html per=a)', () => {
  beforeEach(() => {
    state.program = { startedOn: '2026-10-26', dayNo: 58, totalDays: 58 };
    state.getWeekly.mockReset();
    state.getWeekly.mockImplementation(async (weekOf: string) =>
      answer(weekOf)
    );
  });
  afterEach(() => vi.clearAllMocks());

  it('T-PERF-A1 시작일부터 지금까지를 최신 순으로, 제목·개수·요약이 그 범위를 말하고 겹친 회고는 한 번만 보인다', async () => {
    await openTotal();

    await waitFor(() => expect(cards()).toHaveLength(3));
    expect(
      screen.getByRole('heading', { name: '전체 회고 · 10/26부터' })
    ).toBeVisible();
    expect(retro().getByText(/^3개 · 선생님 편지 0$/)).toBeVisible();
    expect(screen.getByTestId('perf-retro-summary')).toHaveTextContent(
      /전체3회고/
    );
    expect(screen.getByTestId('perf-retro-summary')).toHaveTextContent(
      '전체 AI 요약이 보여요'
    );
    expect(cards().map((card) => card.textContent)).toEqual([
      expect.stringContaining('회고 100'),
      expect.stringContaining('회고 90'),
      expect.stringContaining('회고 1'),
    ]);
    // 이번 주를 뺀 9주(10/26 ~ 12/21)만 더 부른다.
    expect(state.getWeekly).toHaveBeenCalledTimes(9);
    expect(screen.queryByTestId('perf-retro-more')).toBeNull();
  });

  it('T-PERF-A2 막막했던 날 거르기가 전체 범위에 맞는다', async () => {
    const user = await openTotal();
    await waitFor(() => expect(cards()).toHaveLength(3));

    await user.click(screen.getByRole('button', { name: '막막했던 날' }));

    expect(cards()).toHaveLength(1);
  });

  it('T-PERF-A3 일부 주가 실패하면 알리고 다시 불러올 수 있다(빈 목록으로 보이지 않는다)', async () => {
    state.getWeekly.mockImplementation(async () => {
      throw new Error('down');
    });
    const user = await openTotal();

    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
    expect(cards()).toHaveLength(1);
    expect(screen.queryByText('아직 남긴 회고가 없어요')).toBeNull();

    state.getWeekly.mockImplementation(async (weekOf: string) =>
      answer(weekOf)
    );
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }));

    await waitFor(() => expect(cards()).toHaveLength(3));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('T-PERF-A4 주가 많으면 10주씩 받고, 제목은 받은 범위를 말하며 더 보기로 시작일까지 간다', async () => {
    state.program = { startedOn: '2026-09-07', dayNo: 58, totalDays: 58 };
    const user = await openTotal();

    await waitFor(() =>
      expect(screen.getByTestId('perf-retro-more')).toBeVisible()
    );
    expect(state.getWeekly).toHaveBeenCalledTimes(9);
    expect(
      screen.getByRole('heading', { name: '전체 회고 · 10/26부터' })
    ).toBeVisible();

    await user.click(screen.getByTestId('perf-retro-more'));

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: '전체 회고 · 9/7부터' })
      ).toBeVisible()
    );
    expect(state.getWeekly).toHaveBeenCalledTimes(16);
  });

  it('T-PERF-A5 프로그램이 없으면 가입일부터다', async () => {
    state.program = null;
    await openTotal();

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: '전체 회고 · 12/7부터' })
      ).toBeVisible()
    );
    expect(state.getWeekly).toHaveBeenCalledTimes(3);
  });

  it('T-PERF-A7 일부 주만 실패하면 받은 회고는 보이고 실패를 알린다', async () => {
    state.getWeekly.mockImplementation(async (weekOf: string) => {
      if (weekOf === '2026-10-26') throw new Error('down');
      return answer(weekOf);
    });
    await openTotal();

    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
    expect(cards()).toHaveLength(2);
  });

  it('T-PERF-A8 전체 탭에 다녀와도 주간의 필터가 남고, 묶어 보기 제목은 탭을 따른다', async () => {
    const user = await openTotal();
    expect(
      screen.getByRole('heading', { name: '지금까지 묶어 보기' })
    ).toBeVisible();
    await user.click(screen.getByRole('tab', { name: '주간' }));
    expect(
      screen.getByRole('heading', { name: '주마다 묶어 보기' })
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: '막막했던 날' }));

    await user.click(screen.getByRole('tab', { name: '전체' }));
    await user.click(screen.getByRole('tab', { name: '주간' }));

    expect(screen.getByRole('button', { name: '막막했던 날' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('T-PERF-A6 주간 탭은 이번 주만 그대로 보이고 지난 주를 부르지 않는다', async () => {
    const user = await openTotal();
    await user.click(screen.getByRole('tab', { name: '주간' }));

    expect(
      screen.getByRole('heading', { name: '이번 주 회고 · 12/28 ~ 1/3' })
    ).toBeVisible();
    expect(cards()).toHaveLength(1);
    expect(screen.getByTestId('perf-retro-summary')).toHaveTextContent(
      '이번 주 AI 요약이 보여요'
    );
  });
});
