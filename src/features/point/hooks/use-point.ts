'use client';

import { pointKeys, repository } from '@/entities/point';
import { useQuery } from '@tanstack/react-query';

/* ─────────────────────────────────────────────────────
 * 내 포인트 지갑 조회 훅 (repository 래핑)
 * ────────────────────────────────────────────────────*/
export const useMyPointWalletQuery = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: pointKeys.wallet(),
    queryFn: repository.getMyWallet,
    enabled: options?.enabled ?? true,
  });

/* 다음 해설 보기 비용/무료 여부 (버튼·다이얼로그 카피용).
 * 값이 확정되기 전(받는 중·실패)에는 data 를 비운다. 옛 '무료'를 보이고 30 을 빼지 않게, 화면은 빈 값을 30 으로 안내한다. */
export const useSolutionViewCostQuery = (options?: {
  enabled?: boolean;
  attemptId?: string | null;
  challengeId?: number | null;
}) => {
  const attemptId = options?.attemptId ?? null;
  const challengeId = options?.challengeId ?? null;
  const query = useQuery({
    queryKey: [...pointKeys.solutionViewCost(), attemptId, challengeId],
    queryFn: () => repository.getSolutionViewCost({ attemptId, challengeId }),
    enabled: options?.enabled ?? true,
    // 백지 세션이 열리면 같은 문제의 값이 바뀌므로 다시 열 때마다 새로 묻는다.
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const { data, isLoading, isFetching, isError, refetch } = query;
  const unsettled = query.fetchStatus !== 'idle' || isError;
  return {
    data: unsettled ? undefined : data,
    isLoading,
    isFetching,
    isError,
    refetch,
  };
};
