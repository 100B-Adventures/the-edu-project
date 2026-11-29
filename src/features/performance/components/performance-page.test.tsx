import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PerformancePage } from './performance-page';

const periods = {
  week: { pagesWritten: 7, revisions: 3, reviews: 2, exp: 41 },
  month: { pagesWritten: 29, revisions: 11, reviews: 8, exp: 166 },
  total: { pagesWritten: 84, revisions: 31, reviews: 22, exp: 507 },
  weeklyPages: [{ weekStart: '2026-11-23', pages: 7 }],
  activeExpScope: 'MVPH_LEDGER',
};

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useGrowthPeriodsQuery: () => ({
    data: periods,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAppPolicyQuery: () => ({
    data: { scoreTable: { solutionReviseExp: 13 } },
  }),
}));

vi.mock('@/features/dashboard/hooks/use-retrospect-query', () => ({
  useWeeklyRetrospectQuery: () => ({ data: { retrospects: [] } }),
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

    expect(
      within(screen.getByText('쓴 쪽').parentElement as HTMLElement).getByText(
        '7'
      )
    ).toBeVisible();
    expect(screen.getByText('41')).toBeVisible();
    expect(screen.getByText('풀이 고치기 +13 EXP')).toBeVisible();

    await user.click(screen.getByRole('tab', { name: '월간' }));

    expect(screen.getByText('29')).toBeVisible();
    expect(screen.getByText('166')).toBeVisible();
    expect(screen.queryByText('41')).not.toBeInTheDocument();
  });

  it('T-PERF-2 전체 성과에 기간 장부와 다른 활동 기준을 명시한다', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: '전체' }));

    expect(screen.getByText('507')).toBeVisible();
    expect(screen.getByText('오독공 활동 기준')).toBeVisible();
  });

  it('T-PERF-3 개념 지도 보기는 키워드 맵(FR-50) 화면으로 이어진다', () => {
    renderPage();

    expect(screen.getByRole('link', { name: '개념 지도 보기' })).toHaveAttribute(
      'href',
      '/learning/keyword-map'
    );
  });
});
