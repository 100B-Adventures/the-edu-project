import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PerformancePage } from './performance-page';

const block = {
  pagesWritten: 7,
  revisions: 3,
  reviews: 2,
  exp: 41,
  blankSolves: 4,
};

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useAppPolicyQuery: () => ({ data: undefined }),
  useGrowthPeriodsQuery: () => ({
    data: {
      week: block,
      total: block,
      weeklyKinds: [
        { weekStart: '2026-11-16', pages: 2, blankSolves: 1, reviews: 0 },
      ],
      program: { startedOn: '2026-10-26', dayNo: 26, totalDays: 58 },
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
      weekOf: '2026-11-16',
      weekEnd: '2026-11-22',
      aiSummary: null,
      retrospects: [
        {
          id: 1,
          reflectDate: '2026-11-19',
          mood: 'FOCUSED',
          content: '백지에 다 썼다',
        },
      ],
    },
  }),
}));

const letter = (id: number, createdAt: string, body: string) => ({
  id,
  kind: 'RETRO',
  body,
  teacherName: '김지훈',
  createdAt,
  read: false,
});

const renderPage = () => {
  vi.spyOn(backendExtras, 'myLetters').mockResolvedValue({
    items: [
      letter(1, '2026-11-19T22:40:00', '정의 세 개를 이어 쓴 게 좋았어요'),
      letter(2, '2026-11-21T09:05:00', '회고 없는 날에 보낸 편지'),
    ],
    nextCursor: null,
    totalUnread: 2,
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <PerformancePage />
    </QueryClientProvider>
  );
};

describe('내 성과 선생님 편지·회고 카드(시안 perf.html)', () => {
  it('편지는 보낸 날의 회고 카드 안에 이름·새 편지·시각과 함께 보이고, 누르면 읽음이 된다', async () => {
    const mark = vi
      .spyOn(backendExtras, 'markLetterRead')
      .mockResolvedValue(true);
    renderPage();

    const card = within(screen.getByTestId('perf-retro-card'));
    const button = await card.findByRole('button', {
      name: '김지훈 선생님 편지 · 안 읽음',
    });
    expect(button).toHaveTextContent('새 편지');
    expect(button).toHaveTextContent('11/19 22:40');
    expect(button).toHaveTextContent('정의 세 개를 이어 쓴 게 좋았어요');

    await userEvent.click(button);
    await waitFor(() => expect(card.queryByText('새 편지')).toBeNull());
    expect(mark).toHaveBeenCalledWith(1);
  });

  it('회고가 없는 날의 편지는 편지 칸에 남고, 회고 카드에 들어간 편지는 두 번 나오지 않는다', async () => {
    renderPage();

    const section = within(await screen.findByTestId('teacher-letters'));
    expect(section.getByText('회고 없는 날에 보낸 편지')).toBeVisible();
    expect(
      screen.getAllByText('정의 세 개를 이어 쓴 게 좋았어요')
    ).toHaveLength(1);
  });

  it('회고 카드에 내 회고 이름표·요일·내 학습과 같은 기분 말이 보인다', () => {
    renderPage();

    const card = screen.getByTestId('perf-retro-card');
    expect(card).toHaveTextContent('내 회고');
    expect(card).toHaveTextContent('19목뿌듯');
  });

  it('주마다 묶어 보기는 "4주차"와 "11/16 ~ 11/22" 로 적는다', () => {
    renderPage();

    const row = screen.getByTestId('perf-week-row');
    expect(row).toHaveTextContent('4주차');
    expect(row).toHaveTextContent('11/16 ~ 11/22');
  });
});
