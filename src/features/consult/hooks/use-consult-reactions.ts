import { toast } from 'react-toastify';

import {
  ConsultationComment,
  ConsultationReactions,
  consultationCaseKeys,
  repository,
} from '@/entities/consultation-lead';
import { isGloballyNotified } from '@/shared/lib/is-globally-notified';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * 공개 상담 글의 좋아요·댓글(D-149). 읽기는 비로그인도 되고, 쓰기는 로그인 회원만 한다.
 * loggedIn 은 화면이 세션에서 받아 넘긴다(비로그인 읽기는 public 클라이언트로 보낸다).
 */
export function useConsultReactions(caseId: number, loggedIn: boolean) {
  const qc = useQueryClient();
  const reactionsKey = [...consultationCaseKeys.reactions(caseId), loggedIn];
  const commentsKey = [...consultationCaseKeys.comments(caseId), loggedIn];

  const reactions = useQuery({
    queryKey: reactionsKey,
    queryFn: () => repository.getReactions(caseId, loggedIn),
  });
  const comments = useQuery({
    queryKey: commentsKey,
    queryFn: () => repository.getComments(caseId, loggedIn),
  });

  const refreshComments = () =>
    Promise.all([
      qc.invalidateQueries({
        queryKey: consultationCaseKeys.comments(caseId),
      }),
      qc.invalidateQueries({
        queryKey: consultationCaseKeys.reactions(caseId),
      }),
    ]);

  const like = useMutation({
    mutationFn: (liked: boolean) => repository.setLike(caseId, liked),
    onSuccess: (next: ConsultationReactions) =>
      qc.setQueryData(reactionsKey, next),
  });
  const addComment = useMutation({
    mutationFn: (content: string) => repository.addComment(caseId, content),
    onSuccess: () => {
      void refreshComments();
    },
  });
  const deleteComment = useMutation({
    mutationFn: (commentId: number) =>
      repository.deleteComment(caseId, commentId),
    // 다시 받기 전에 지운 것을 뺀다. 다음 삭제가 다시 받기를 끊어도 다시 눌리지 않는다.
    onSuccess: async (_result, commentId) => {
      // 지우기 전에 나간 조회가 늦게 도착해 지운 댓글을 되살리지 않게 먼저 끊는다.
      await qc.cancelQueries({
        queryKey: consultationCaseKeys.comments(caseId),
      });
      qc.setQueriesData<ConsultationComment[]>(
        { queryKey: consultationCaseKeys.comments(caseId) },
        (list) => list?.filter((comment) => comment.commentId !== commentId)
      );
      return refreshComments();
    },
    onError: (error) => {
      if (isGloballyNotified(error)) return;
      toast.error('댓글을 지우지 못했어요. 잠시 뒤 다시 해 주세요.');
    },
  });
  const hideComment = useMutation({
    mutationFn: (input: { commentId: number; hidden: boolean }) =>
      repository.setCommentHidden(input.commentId, input.hidden),
    onSuccess: () => {
      void refreshComments();
    },
  });
  const report = useMutation({
    mutationFn: (input: {
      commentId?: number;
      reason: string;
      detail?: string;
    }) => repository.report(caseId, input),
  });

  return {
    reactions,
    comments,
    like,
    addComment,
    deleteComment,
    hideComment,
    report,
  };
}
