import { WeeklyRetroCard } from '@/features/dashboard/components/student/weekly-retro-card';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ save: vi.fn() }));

vi.mock('@/features/dashboard/hooks/use-retrospect-query', () => ({
  useTodayRetrospectQuery: () => ({
    isPending: false,
    isError: false,
    data: { date: '2026-12-01', written: false, retrospect: null },
  }),
  useWeeklyRetrospectQuery: () => ({ data: { retrospects: [] } }),
  useSaveRetrospect: () => ({ mutate: mocks.save, isPending: false }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useAppPolicyQuery: () => ({ data: { scoreTable: { retrospectExp: 10 } } }),
  useReceivedMessagesQuery: () => ({ data: [] }),
}));

describe('T-ELM-TD13·TD14·TD15 오늘 회고 카드(시안 today.html)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('T-ELM-TD14 기분 칩은 뿌듯·아쉬움·지침·막막 넷이고 "밀림" 은 없다', () => {
    render(<WeeklyRetroCard />);
    for (const label of ['뿌듯', '아쉬움', '지침', '막막'])
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    expect(screen.queryByText('밀림')).not.toBeInTheDocument();
    expect(screen.queryByText('계획대로')).not.toBeInTheDocument();
  });

  it('T-ELM-TD13 회고 입력은 "오늘 가장 막힌 한 줄" 한 칸이다', () => {
    render(<WeeklyRetroCard />);
    expect(screen.getByLabelText('오늘 가장 막힌 한 줄')).toBeInTheDocument();
    expect(screen.queryByLabelText('아쉬운 것')).not.toBeInTheDocument();
  });

  it('T-ELM-TD15 버튼은 "회고 남기기 · +10 EXP" 이고 누르면 기분(enum 유지)과 한 줄을 저장한다', async () => {
    render(<WeeklyRetroCard />);
    expect(
      screen.getByRole('button', { name: '회고 남기기 · +10 EXP' })
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '막막' }));
    await userEvent.type(
      screen.getByLabelText('오늘 가장 막힌 한 줄'),
      '부호가 헷갈렸다'
    );
    await userEvent.click(screen.getByRole('button', { name: /회고 남기기/ }));
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expect(mocks.save.mock.calls[0]?.[0].input).toEqual({
      mood: 'TIRED',
      content: '부호가 헷갈렸다',
    });
  });

  it('T-ELM-TD13b 아무것도 고르지 않고 남기면 저장하지 않고 안내를 보인다', async () => {
    render(<WeeklyRetroCard />);
    await userEvent.click(screen.getByRole('button', { name: /회고 남기기/ }));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('한 줄 회고');
  });

  it('T-ELM-TD15b 인터넷이 끊긴 동안 저장 단추는 잠기고, 다시 연결되면 쓰던 글 그대로 풀린다', async () => {
    const onLine = vi.spyOn(window.navigator, 'onLine', 'get');
    try {
      onLine.mockReturnValue(true);
      render(<WeeklyRetroCard />);
      const line = screen.getByLabelText('오늘 가장 막힌 한 줄');
      await userEvent.type(line, '부호가 헷갈렸다');
      const save = screen.getByRole('button', { name: /회고 남기기/ });

      onLine.mockReturnValue(false);
      act(() => void window.dispatchEvent(new Event('offline')));
      expect(save).toBeDisabled();
      await userEvent.click(save);
      expect(mocks.save).not.toHaveBeenCalled();
      expect(line).toHaveValue('부호가 헷갈렸다');

      onLine.mockReturnValue(true);
      act(() => void window.dispatchEvent(new Event('online')));
      expect(save).toBeEnabled();
      expect(line).toHaveValue('부호가 헷갈렸다');
    } finally {
      onLine.mockRestore();
    }
  });
});
