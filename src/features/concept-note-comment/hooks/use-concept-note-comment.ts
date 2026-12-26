import {
  conceptNoteCommentKeys,
  conceptNoteCommentRepository,
} from '@/entities/concept-note-comment';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** 서버가 읽는 중(IN_PROGRESS)이면 4초마다 다시 본다. 방금 저장·업로드한 직후(waiting)엔 아직 안 만든 상태도 같이 기다린다. */
const POLL_MS = 4000;

export const useConceptNoteComment = (
  pageId: number | null,
  versionId: number | null,
  options: { waiting?: boolean } = {}
) =>
  useQuery({
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'IN_PROGRESS' ||
        (options.waiting && status === 'NOT_GENERATED')
        ? POLL_MS
        : false;
    },
    queryKey: [...conceptNoteCommentKeys.all, pageId, versionId],
    queryFn: () =>
      conceptNoteCommentRepository.get(pageId as number, versionId as number),
    enabled: pageId !== null && versionId !== null,
    retry: false,
  });

/** 머리 칩과 말풍선이 같은 요청의 진행·실패를 함께 본다(useMutationState). */
export const GENERATE_COMMENT_KEY = [
  'concept-note-comment',
  'generate',
] as const;

export const useGenerateConceptNoteComment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: GENERATE_COMMENT_KEY,
    mutationFn: ({
      pageId,
      versionId,
    }: {
      pageId: number;
      versionId: number;
    }) => conceptNoteCommentRepository.generate(pageId, versionId),
    onSuccess: (comment) =>
      queryClient.setQueryData(
        conceptNoteCommentKeys.detail(comment.pageId, comment.versionId),
        comment
      ),
    // 거절된 이유(이미 읽는 중·한도)가 서버 상태에 반영돼 있으니 다시 읽는다.
    onError: (_error, { pageId, versionId }) =>
      queryClient.invalidateQueries({
        queryKey: conceptNoteCommentKeys.detail(pageId, versionId),
      }),
  });
};
