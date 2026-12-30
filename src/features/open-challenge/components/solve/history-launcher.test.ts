import { type ReactNode, createElement } from 'react';

import { solutionNoteRepository } from '@/entities/solution-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useHistoryLauncher } from './history-launcher';

const detail = vi.hoisted(() => ({
  data: null as null | {
    attempts: unknown[];
    reviews: { reviewId: number; content: string; isActive: boolean }[];
  },
}));

vi.mock('../../hooks/use-open-challenge', () => ({
  useMyOpenChallengeDetailQuery: () => ({ data: detail.data }),
  useWithdrawChallengeReviewMutation: () => ({}),
}));

const getHistory = vi.spyOn(solutionNoteRepository, 'getHistory');

const notes = (totalCount: number) =>
  getHistory.mockResolvedValue({ items: [], totalCount });

const render = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useHistoryLauncher(4030), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children),
  });
};

describe('예전 풀이 런처(FDD §20.4.14 SN3·§20.4.15 BK1, 3.1.9 solve.html:567)', () => {
  beforeEach(() => {
    detail.data = null;
    getHistory.mockReset();
  });

  it('T-ELM-SN3 숫자는 목록에 나오는 풀이노트 수다(시도·후기 수가 아니다)', async () => {
    detail.data = { attempts: [1, 2, 3], reviews: [] };
    notes(2);
    const { result } = render();
    await waitFor(() => expect(result.current.panel?.badge).toBe(2));
    expect(result.current.panel?.title).toBe('예전 풀이 2');
  });

  it('T-ELM-SN3 거절: 제출하지 않은 시도만 있으면 런처를 만들지 않는다', async () => {
    detail.data = { attempts: [{ status: 'AI_COACHING' }], reviews: [] };
    notes(0);
    const { result } = render();
    await waitFor(() => expect(getHistory).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(result.current.panel).toBeNull();
  });

  it('T-ELM-SN3 공개 중인 손풀이만 있으면 내리기를 위해 숫자 없이 연다', async () => {
    detail.data = {
      attempts: [1],
      reviews: [{ reviewId: 41, content: '', isActive: true }],
    };
    notes(0);
    const { result } = render();
    await waitFor(() => expect(result.current.panel).not.toBeNull());
    expect(result.current.panel?.badge).toBeUndefined();
  });

  it('T-ELM-BK1 거절: 기록이 없으면 런처도 조회도 없다', () => {
    detail.data = { attempts: [], reviews: [] };
    const { result } = render();
    expect(result.current.panel).toBeNull();
    expect(getHistory).not.toHaveBeenCalled();
  });
});
