import type { ReactNode } from 'react';

import { openChallengeKeys, repository } from '@/entities/open-challenge';
import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePrefetchContinueSolve } from './use-prefetch-continue-solve';

const wrap = (client: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };

describe('이어서 풀기 풀이 화면 미리 받기 (p58 390 걷기 P58-submit 7단계)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('P58-PF-1 문제가 있는 날은 문제 상세와 낸 풀이노트 조회를 같이 받아 캐시에 둔다', async () => {
    const detail = vi
      .spyOn(repository, 'getDetail')
      .mockResolvedValue({ id: 4311 } as never);
    const history = vi
      .spyOn(solutionNoteRepository, 'getHistory')
      .mockResolvedValue({ items: [] } as never);
    const client = new QueryClient();
    renderHook(
      () =>
        usePrefetchContinueSolve('/open-challenge/4311?from=program&day=15'),
      { wrapper: wrap(client) }
    );
    await waitFor(() => {
      expect(
        client.getQueryData(openChallengeKeys.detail('4311'))
      ).toBeTruthy();
      expect(
        client.getQueryData(solutionNoteKeys.byChallenge(4311))
      ).toBeTruthy();
    });
    expect(detail).toHaveBeenCalledWith('4311');
    expect(history).toHaveBeenCalledWith(4311);
  });

  it('P58-PF-2 풀이 화면이 아닌 주소(문제 목록 /)면 아무것도 받지 않는다', () => {
    const detail = vi.spyOn(repository, 'getDetail');
    const history = vi.spyOn(solutionNoteRepository, 'getHistory');
    renderHook(() => usePrefetchContinueSolve('/'), {
      wrapper: wrap(new QueryClient()),
    });
    renderHook(() => usePrefetchContinueSolve(null), {
      wrapper: wrap(new QueryClient()),
    });
    expect(detail).not.toHaveBeenCalled();
    expect(history).not.toHaveBeenCalled();
  });
});
