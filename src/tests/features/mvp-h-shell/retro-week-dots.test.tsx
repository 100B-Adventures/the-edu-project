import { WeeklyRetroCard } from '@/features/dashboard/components/student/weekly-retro-card';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/dashboard/hooks/use-retrospect-query', () => ({
  useTodayRetrospectQuery: () => ({
    isPending: false,
    isError: false,
    data: { date: '2026-12-02', written: false, retrospect: null },
  }),
  useWeeklyRetrospectQuery: () => ({
    data: {
      retrospects: [
        { id: 1, reflectDate: '2026-11-30', content: 'a', mood: null },
        { id: 2, reflectDate: '2026-12-01', content: 'b', mood: null },
      ],
    },
  }),
  useSaveRetrospect: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useAppPolicyQuery: () => ({ data: { scoreTable: { retrospectExp: 10 } } }),
  useReceivedMessagesQuery: () => ({ data: [] }),
}));

describe('오늘 회고 카드 순서·주간 점(시안 today.html, FDD v3.0.9 TD13~15)', () => {
  it('T-RETRO10 한 줄 입력이 기분 칩보다 앞에 오고 버튼은 +10 EXP, 월~일 7개 점 중 쓴 날 2개가 채워진다', () => {
    render(<WeeklyRetroCard />);
    const line = screen.getByTestId('student-retrospect-line');
    const chip = screen.getByTestId('student-retrospect-mood-proud');
    expect(
      line.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByTestId('student-retrospect-save')).toHaveTextContent(
      '+10 EXP'
    );
    const dots = screen.getByTestId('retro-week-dots').querySelectorAll('li');
    expect(dots).toHaveLength(7);
    expect(
      Array.from(dots).filter(
        (li) => li.getAttribute('data-written') === 'true'
      )
    ).toHaveLength(2);
  });
});
