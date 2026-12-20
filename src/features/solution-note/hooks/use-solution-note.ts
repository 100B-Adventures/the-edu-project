import {
  type ReviseSolutionNotePayload,
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { reviewKeys } from '@/entities/wrong-answer';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * 이 문제에 이미 제출한 내 풀이노트(최신 1건)를 찾는다(AC-70g, FDD E-SLV-4).
 * 기록이 없으면 noteId 는 null 이고, 확인이 끝나기 전에는 isChecking 이다.
 */
export const useSubmittedSolutionNoteQuery = (
  challengeId: number,
  enabled: boolean
) => {
  const query = useQuery({
    queryKey: solutionNoteKeys.byChallenge(challengeId),
    queryFn: () => solutionNoteRepository.getHistory(challengeId),
    enabled: enabled && Number.isInteger(challengeId) && challengeId > 0,
    // 한 번 실패했다고 조용히 풀이 화면으로 떨어지면 같은 주소가 열 때마다 다른 화면이 된다. 두 번 더 시도하고, 끝내 실패하면 그때 풀이 화면을 연다.
    retry: 2,
    retryDelay: 400,
  });
  return {
    isChecking: enabled && query.isPending && !query.isError,
    noteId: query.data?.items[0]?.solutionNoteId ?? null,
  };
};

export const useSolutionNoteDetailQuery = (id: number) =>
  useQuery({
    queryKey: solutionNoteKeys.detail(id),
    queryFn: () => solutionNoteRepository.getDetail(id),
  });

export const useSolutionExplanationQuery = (id: number) =>
  useQuery({
    queryKey: solutionNoteKeys.explanation(id),
    queryFn: () => solutionNoteRepository.getExplanation(id),
    retry: false,
    // 열람은 서버에 기록이 남는 POST 라 창 포커스·재마운트마다 다시 부르지 않는다.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

export const useReviseSolutionNoteMutation = (id: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ReviseSolutionNotePayload) =>
      solutionNoteRepository.revise(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: solutionNoteKeys.detail(id),
      });
    },
  });
};

export const useSaveStuckReasonsMutation = (id: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reasons: string[]) =>
      solutionNoteRepository.saveStuckReasons(id, reasons),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
};

/** '백지에 다시 풀기'(D-158): 눌렀을 때 쓸 오답·회독 행을 받는다. 보상·회차는 바뀌지 않고, 목록만 새로 읽게 한다. */
export const useOpenBlankMutation = (id: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => solutionNoteRepository.openBlank(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: reviewKeys.all });
      await queryClient.invalidateQueries({
        queryKey: solutionNoteKeys.detail(id),
      });
    },
  });
};
