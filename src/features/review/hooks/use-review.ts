import { useRef } from 'react';

import {
  type BlankRetryPayload,
  type ReviewCardsQuery,
  type ReviewImportPayload,
  type ReviewView,
  reviewKeys,
  reviewRepository,
} from '@/entities/wrong-answer';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

export const useReviewOverviewQuery = (view: ReviewView, enabled = true) =>
  useQuery({
    queryKey: reviewKeys.overview(view),
    queryFn: () => reviewRepository.getOverview(view),
    enabled,
  });

export const useReviewCardsQuery = (query: ReviewCardsQuery, enabled = true) =>
  useQuery({
    queryKey: reviewKeys.cards(query),
    queryFn: () => reviewRepository.getCards(query),
    enabled,
  });

/** 튜토리얼 T2 퀘스트 첫 칸의 운영 지정 문제(PRD AC-62c). 퀘스트에 TUTORIAL 칸이 있을 때만 읽는다. */
export const useReviewTutorialProblemQuery = (enabled = true) =>
  useQuery({
    queryKey: reviewKeys.tutorialProblem(),
    queryFn: () => reviewRepository.getTutorialProblem(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

/** 내가 넣은 문제(PRD E-UP-1 '아직 넣은 문제가 없어요' 의 반대편). 창을 열 때만 읽는다. */
export const useReviewImportListQuery = (enabled = true) =>
  useQuery({
    queryKey: reviewKeys.imports(),
    queryFn: () => reviewRepository.getImports(),
    enabled,
  });

/**
 * 카드 목록을 20장씩 이어 받는다(A116). 전체 보기는 모든 쪽을 받아 와서 머리의 문제 수와 카드 수가 같아진다.
 */
export const useReviewCardsInfiniteQuery = (
  query: ReviewCardsQuery,
  enabled = true
) =>
  useInfiniteQuery({
    queryKey: [...reviewKeys.cards(query), 'pages'],
    queryFn: ({ pageParam }) =>
      reviewRepository.getCards(query, pageParam as number),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0);
      return lastPage.items.length > 0 && loaded < lastPage.totalCount
        ? allPages.length
        : undefined;
    },
    enabled,
  });

/**
 * 가져오기 한 번의 뜻(intent)마다 키 하나. 성공할 때까지는 같은 키를 쓰므로 더블클릭·재시도가 한 번만 반영되고,
 * 성공한 뒤에는 새 키로 바뀌어 다음 가져오기가 첫 응답을 되돌려받지 않는다(교차 리뷰 P1-6).
 */
export const useImportProblemsMutation = () => {
  const queryClient = useQueryClient();
  const keyRef = useRef<string | null>(null);
  return useMutation({
    mutationFn: (input: ReviewImportPayload) => {
      keyRef.current ??= `imp-${crypto.randomUUID()}`;
      return reviewRepository.importProblems(input, keyRef.current);
    },
    onSuccess: async () => {
      keyRef.current = null;
      await queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
};

export const useRandomProblemMutation = () =>
  useMutation({ mutationFn: () => reviewRepository.getRandomProblem() });

export const useStartBlankSessionMutation = () =>
  useMutation({
    mutationFn: (wrongAnswerId: number) =>
      reviewRepository.startBlankSession(wrongAnswerId),
  });

export const useFinishBlankRetryMutation = (wrongAnswerId: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    // 백지 세션 하나는 한 번만 끝난다. 세션 번호가 곧 이 요청의 키다(교차 리뷰 P1-6).
    mutationFn: (input: BlankRetryPayload) =>
      reviewRepository.finishBlankRetry(
        wrongAnswerId,
        input,
        `blank-${input.blankSessionId}`
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
};
