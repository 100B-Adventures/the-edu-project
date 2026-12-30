import { renderWithProviders } from '@/tests/utils';
import { IsRestoringProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { HistoryListPanel } from './history-list-panel';

const state = vi.hoisted(() => ({
  reviews: [] as { reviewId: number; content: string; isActive: boolean }[],
  withdraw: vi.fn(),
  fail: false,
  // 실패 뒤 다시 읽었을 때 남는 목록
  afterFail: null as null | [],
}));

vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byChallenge: (id: number) => ['history', id] },
  solutionNoteRepository: { getHistory: () => Promise.resolve({ items: [] }) },
}));

vi.mock('../../hooks/use-open-challenge', async () => {
  const { useState } = await import('react');
  return {
    useMyOpenChallengeDetailQuery: () => ({
      data: { reviews: state.reviews },
    }),
    useWithdrawChallengeReviewMutation: () => {
      const [result, setResult] = useState<'success' | 'error' | null>(null);
      return {
        isPending: false,
        isSuccess: result === 'success',
        isError: result === 'error',
        mutate: (id: string) => {
          state.withdraw(id);
          if (state.fail) {
            state.reviews = state.afterFail ?? state.reviews;
            setResult('error');
            return;
          }
          state.reviews = [];
          setResult('success');
        },
      };
    },
  };
});

describe('HistoryListPanel 공개한 손풀이 내리기', () => {
  beforeEach(() => {
    state.reviews = [];
    state.withdraw.mockReset();
    state.fail = false;
    state.afterFail = null;
  });

  test('확인 창을 거쳐 내리고, 내린 뒤에는 단추가 사라진다', async () => {
    const user = userEvent.setup();
    state.reviews = [{ reviewId: 41, content: '', isActive: true }];
    renderWithProviders(<HistoryListPanel challengeId="7" />);

    await user.click(
      screen.getByRole('button', { name: '공개한 손풀이 내리기' })
    );
    expect(state.withdraw).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '내리기' }));

    expect(state.withdraw).toHaveBeenCalledTimes(1);
    expect(state.withdraw).toHaveBeenCalledWith('41');
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('손풀이를 내렸어요.')
    );
    expect(
      screen.queryByRole('button', { name: '공개한 손풀이 내리기' })
    ).not.toBeInTheDocument();
  });

  test.each([
    ['서버 실패', null, '내리지 못했어요.', 1],
    ['다른 창에서 이미 내림', [] as [], '이미 내린 풀이예요.', 0],
  ])('%s: 결과를 알린다', async (_, afterFail, message, buttons) => {
    const user = userEvent.setup();
    state.reviews = [{ reviewId: 41, content: '', isActive: true }];
    state.fail = true;
    state.afterFail = afterFail;
    renderWithProviders(<HistoryListPanel challengeId="7" />);

    await user.click(
      screen.getByRole('button', { name: '공개한 손풀이 내리기' })
    );
    await user.click(screen.getByRole('button', { name: '내리기' }));

    expect(screen.getByRole('status')).toHaveTextContent(message);
    expect(
      screen.queryAllByRole('button', { name: '공개한 손풀이 내리기' })
    ).toHaveLength(buttons);
  });

  test.each([
    ['공개한 것이 없다', []],
    ['이미 내렸다', [{ reviewId: 1, content: '', isActive: false }]],
    ['글 풀이만 공개 중이다', [{ reviewId: 2, content: '{}', isActive: true }]],
  ])('%s: 내리기 단추를 보이지 않는다', (_, reviews) => {
    state.reviews = reviews;
    renderWithProviders(<HistoryListPanel challengeId="7" />);
    expect(
      screen.queryByRole('button', { name: '공개한 손풀이 내리기' })
    ).not.toBeInTheDocument();
  });
});

describe('HistoryListPanel 불러오기 전', () => {
  test('T-HIST-LOAD 복원 중에는 "불러오지 못했어요"를 보이지 않는다', () => {
    renderWithProviders(
      <IsRestoringProvider value>
        <HistoryListPanel challengeId="999" />
      </IsRestoringProvider>
    );
    expect(screen.queryByText('예전 풀이를 불러오지 못했어요.')).toBeNull();
  });
});
