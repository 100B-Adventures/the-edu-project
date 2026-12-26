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
    // 서버가 돌려준 수정본(내용·수정 시각)을 그대로 캐시에 넣는다.
    onSuccess: (updated) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) => updateCachedComment(current, updated)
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
    // 숨김 API 는 본문을 돌려주지 않는다. 요청한 commentId·hidden 으로 그 댓글만 바꾼다.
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

export const useSetCommunityCommentsEnabled = (publicNoteId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (enabled: boolean) =>
      communityCommentRepository.setCommentsEnabled(publicNoteId, enabled),
    // 작성 가능 여부(canWrite)는 서버가 설정과 권한으로 다시 계산한다. 설정만 바꾸고 끝내면
    // 다시 켜도 작성기가 새로고침 전까지 읽기 전용으로 남는다. 바로 반영한 뒤 서버에서 다시 읽는다.
    onSuccess: ({ commentsEnabled }) => {
      queryClient.setQueryData<CommunityCommentThread>(
        communityCommentKeys.detail(publicNoteId),
        (current) => (current ? { ...current, commentsEnabled } : current)
      );
      return queryClient.invalidateQueries({
        queryKey: communityCommentKeys.detail(publicNoteId),
      });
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
    onSuccess: async (_result, commentId) => {
      // 지우기 전에 나간 조회가 늦게 도착해 지운 댓글을 되살리지 않게 먼저 끊는다.
      await queryClient.cancelQueries({
        queryKey: communityCommentKeys.detail(publicNoteId),
      });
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
      // 위에서 끊은 조회(설정 변경 뒤 다시 읽기 등)를 다시 보낸다. 안 보내면 작성 가능 여부가 옛 값에 멈춘다.
      return queryClient.invalidateQueries({
        queryKey: communityCommentKeys.detail(publicNoteId),
      });
    },
  });
};
