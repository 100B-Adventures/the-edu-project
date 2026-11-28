import {
  conceptNoteCommentKeys,
  conceptNoteCommentRepository,
} from '@/entities/concept-note-comment';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const useConceptNoteComment = (
  pageId: number | null,
  versionId: number | null
) =>
  useQuery({
    queryKey: [...conceptNoteCommentKeys.all, pageId, versionId],
    queryFn: () =>
      conceptNoteCommentRepository.get(pageId as number, versionId as number),
    enabled: pageId !== null && versionId !== null,
    retry: false,
  });

export const useGenerateConceptNoteComment = () => {
  const queryClient = useQueryClient();
  return useMutation({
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
  });
};
