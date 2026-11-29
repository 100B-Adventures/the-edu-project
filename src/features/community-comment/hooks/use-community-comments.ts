import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { communityCommentRepository } from '../api/community-comment.repository';
import type {
  CommunityComment,
  CommunityCommentThread,
  CreateCommunityCommentRequest,
} from '../model/community-comment.dto';

export const communityCommentKeys = {
  detail: (publicNoteId: number) =>
    ['mvp-h', 'public-note', publicNoteId, 'comments'] as const,
};

export const useCommunityComments = (publicNoteId: number) =>
  useQuery({
    queryKey: communityCommentKeys.detail(publicNoteId),
    queryFn: () => communityCommentRepository.list(publicNoteId),
    retry: false,
  });

const updateCachedComment = (
  current: CommunityCommentThread | undefined,
  updated: CommunityComment
) =>
  current
    ? {
        ...current,
        comments: current.comments.map((comment) =>
          comment.id === updated.id ? updated : comment
        ),
      }
    : current;

export const useCreateCommunityComment = (publicNoteId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateCommunityCommentRequest) =>
      communityCommentRepository.create(publicNoteId, request),
    onSuccess: (created) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) =>
          current
            ? { ...current, comments: [...current.comments, created] }
            : current
      );
    },
  });
};

export const useUpdateCommunityComment = (publicNoteId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      commentId,
      content,
    }: {
      commentId: number;
      content: string;
    }) =>
      communityCommentRepository.update(publicNoteId, commentId, { content }),
    onSuccess: (_result, { commentId, hidden }) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) =>
          current
            ? {
                ...current,
                comments: current.comments.map((comment) =>
                  comment.id === commentId
                    ? { ...comment, hiddenByOwner: hidden }
                    : comment
                ),
              }
            : current
      );
    },
  });
};

export const useSetCommunityCommentVisibility = (publicNoteId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      commentId,
      hidden,
    }: {
      commentId: number;
      hidden: boolean;
    }) =>
      communityCommentRepository.setVisibility(publicNoteId, commentId, hidden),
    onSuccess: (updated) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) => updateCachedComment(current, updated)
      );
    },
  });
};

export const useSetCommunityCommentsEnabled = (publicNoteId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (enabled: boolean) =>
      communityCommentRepository.setCommentsEnabled(publicNoteId, enabled),
    onSuccess: ({ commentsEnabled }) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) => (current ? { ...current, commentsEnabled } : current)
      );
    },
  });
};

export const useReportCommunityComment = () =>
  useMutation({
    mutationFn: (commentId: number) =>
      communityCommentRepository.reportComment(commentId),
  });

export const useBlockCommunityCommentAuthor = () =>
  useMutation({
    mutationFn: (memberId: number) =>
      communityCommentRepository.blockCommentAuthor(memberId),
  });

export const useDeleteCommunityComment = (publicNoteId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: number) =>
      communityCommentRepository.remove(publicNoteId, commentId),
    onSuccess: (_result, commentId) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) =>
          current
            ? {
                ...current,
                comments: current.comments.map((comment) =>
                  comment.id !== commentId
                    ? comment
                    : {
                        ...comment,
                        content: '삭제된 댓글입니다',
                        deleted: true,
                        canEdit: false,
                        canDelete: false,
                      }
                ),
              }
            : current
      );
    },
  });
};
