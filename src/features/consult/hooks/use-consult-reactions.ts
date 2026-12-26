import {
  ConsultationReactions,
  consultationCaseKeys,
  repository,
} from '@/entities/consultation-lead';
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
    // 목록을 다시 받을 때까지 요청 중으로 둔다. 지운 댓글이 남은 사이에 또 누를 수 없다.
    onSuccess: refreshComments,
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

  return { reactions, comments, like, addComment, deleteComment, hideComment, report };
}
