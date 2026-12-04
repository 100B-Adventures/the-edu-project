import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { useSubmittedSolutionNoteQuery } from './use-solution-note';

const mocks = vi.hoisted(() => ({ getHistory: vi.fn() }));

vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byChallenge: (id: number) => ['sn', 'challenge', id] },
  solutionNoteRepository: { getHistory: mocks.getHistory },
}));
vi.mock('@/entities/wrong-answer', () => ({ reviewKeys: { all: ['review'] } }));

const wrapper = ({ children }: { children: ReactNode }) => {
  const client = new QueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

describe('AC-70g 제출한 문제 재진입은 응답 순서와 무관하게 같은 결과다', () => {
  beforeEach(() => mocks.getHistory.mockReset());

  test('T-REE-1 첫 조회가 일시 실패해도 다시 시도해 같은 풀이노트 id 를 돌려준다', async () => {
    mocks.getHistory
      .mockRejectedValueOnce(new Error('일시 장애'))
      .mockResolvedValueOnce({ items: [{ solutionNoteId: 1 }] });
    const { result } = renderHook(
      () => useSubmittedSolutionNoteQuery(4006, true),
      { wrapper }
    );
    expect(result.current.isChecking).toBe(true);
    await waitFor(() => expect(result.current.noteId).toBe(1), {
      timeout: 4000,
    });
    expect(result.current.isChecking).toBe(false);
    expect(mocks.getHistory).toHaveBeenCalledTimes(2);
  });

  test('T-REE-2 기록이 없으면 noteId 는 null 이고 확인이 끝난다', async () => {
    mocks.getHistory.mockResolvedValue({ items: [] });
    const { result } = renderHook(
      () => useSubmittedSolutionNoteQuery(4006, true),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isChecking).toBe(false));
    expect(result.current.noteId).toBeNull();
  });

  test('T-REE-3 꺼져 있으면(상세 전·비로그인·시험) 조회하지 않는다', () => {
    renderHook(() => useSubmittedSolutionNoteQuery(4006, false), { wrapper });
    expect(mocks.getHistory).not.toHaveBeenCalled();
  });
});
