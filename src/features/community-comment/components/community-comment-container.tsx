'use client';

import { useState } from 'react';

import { useSession } from '@/providers/session/session-context';
import { PUBLIC } from '@/shared/constants';
import { usePendingIds } from '@/shared/hooks/use-pending-ids';
import axios from 'axios';

import {
  useBlockCommunityCommentAuthor,
  useCommunityComments,
  useCreateCommunityComment,
  useDeleteCommunityComment,
  useReportCommunityComment,
  useSetCommunityCommentVisibility,
  useSetCommunityCommentsEnabled,
  useUpdateCommunityComment,
} from '../hooks/use-community-comments';
import {
  type CommentAction,
  CommunityCommentPanel,
} from './community-comment-panel';

type ErrorPayload = {
  code?: string;
  errorCode?: string;
  message?: string;
  data?: { code?: string; errorCode?: string; message?: string };
};

const mutationErrorMessage = (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    return '댓글을 등록하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  }

  const status = error.response?.status;
  if (status === 403) {
    return '댓글은 이용 권한이 있는 학생만 남길 수 있어요.';
  }
  if (status === 404) {
    return '공개 중인 노트를 찾지 못했어요. 커뮤니티에서 다시 열어 주세요.';
  }

  const payload = error.response?.data as ErrorPayload | undefined;
  const code =
    payload?.errorCode ??
    payload?.code ??
    payload?.data?.errorCode ??
    payload?.data?.code;
  if (status === 422 || code === 'PROHIBITED_CONTENT') {
    return '금칙어, 연락처, 외부 링크는 댓글에 쓸 수 없어요.';
  }
  if (status === 429 || code === 'RATE_LIMITED') {
    return '댓글은 1분에 5개까지 쓸 수 있어요. 잠시 뒤 다시 시도해 주세요.';
  }
  if (status === 409 && code === 'COMMENTS_DISABLED') {
    return '이 노트는 댓글을 받지 않고 있어요. 작성한 내용은 그대로 두었어요.';
  }
  if (status === 409 && code === 'COMMENT_REPLY_DEPTH_EXCEEDED') {
    return '답글에는 다시 답글을 달 수 없어요. 원댓글에 남겨 주세요.';
  }
  if (status === 400 || code?.includes('VALID')) {
    return '댓글은 공백 없이 500자 안으로 작성해 주세요.';
  }

  return '댓글을 등록하지 못했어요. 작성한 내용은 그대로 두었어요.';
};

const deleteErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 403) {
    return '내가 쓴 댓글만 삭제할 수 있어요.';
  }
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return '이미 삭제됐거나 찾을 수 없는 댓글이에요. 목록을 다시 불러와 주세요.';
  }
  return '댓글을 삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
};

export const CommunityCommentContainer = ({
  publicNoteId,
}: {
  publicNoteId: number;
}) => {
  const { status, member } = useSession();
  const comments = useCommunityComments(publicNoteId);
  const create = useCreateCommunityComment(publicNoteId);
  const update = useUpdateCommunityComment(publicNoteId);
  const remove = useDeleteCommunityComment(publicNoteId);
  const deleting = usePendingIds<number>();
  // remove.error 는 마지막에 누른 것만 따라간다. 실패는 댓글마다 따로 남긴다.
  const [deleteErrors, setDeleteErrors] = useState<
    ReadonlyMap<number, unknown>
  >(new Map());
  const visibility = useSetCommunityCommentVisibility(publicNoteId);
  const settings = useSetCommunityCommentsEnabled(publicNoteId);
  const report = useReportCommunityComment();
  const blockAuthor = useBlockCommunityCommentAuthor();
  const [draft, setDraft] = useState('');
  const [activeAction, setActiveAction] = useState<CommentAction | null>(null);
  const [actionDraft, setActionDraft] = useState('');

  // 목록에서 사라졌거나 지워진 댓글의 실패 안내는 내린다. 남으면 다른 실패 안내를 가린다.
  const deleteFailures = [...deleteErrors].filter(([id]) =>
    comments.data?.comments.some(
      (comment) => comment.id === id && !comment.deleted
    )
  );

  const resetMutationErrors = () => {
    create.reset();
    update.reset();
    remove.reset();
    setDeleteErrors(new Map());
    visibility.reset();
    settings.reset();
    report.reset();
    blockAuthor.reset();
  };

  const setDeleteError = (commentId: number, error: unknown) =>
    setDeleteErrors((errors) => {
      const next = new Map(errors);
      if (error === null) next.delete(commentId);
      else next.set(commentId, error);
      return next;
    });

  const deleteComment = (commentId: number) =>
    void deleting.run(commentId, async () => {
      setDeleteError(commentId, null);
      try {
        await remove.mutateAsync(commentId);
      } catch (error) {
        setDeleteError(commentId, error);
      }
    });

  const closeAction = () => {
    setActiveAction(null);
    setActionDraft('');
  };

  const createComment = () => {
    const content = draft.trim();
    if (!content || create.isPending) return;

    create.mutate(
      { content, parentCommentId: null },
      {
        onSuccess: () => setDraft(''),
      }
    );
  };

  const submitAction = () => {
    const content = actionDraft.trim();
    if (!activeAction || !content || create.isPending || update.isPending)
      return;

    if (activeAction.type === 'reply') {
      create.mutate(
        { content, parentCommentId: activeAction.commentId },
        { onSuccess: closeAction }
      );
      return;
    }

    update.mutate(
      { commentId: activeAction.commentId, content },
      { onSuccess: closeAction }
    );
  };

  const loginHref = `${PUBLIC.CORE.LOGIN}?redirect=${encodeURIComponent(
    `/community/notes/${publicNoteId}`
  )}`;
  const composerAccess =
    status !== 'authenticated'
      ? 'guest'
      : member?.role === 'ROLE_MEMBER' || member?.role === 'ROLE_PARENT'
        ? 'member-read-only'
        : comments.data?.commentsEnabled === false
          ? 'comments-disabled'
          : comments.data?.canWrite === true
            ? 'allowed'
            : 'member-read-only';

  /* 볼 권한이 없어졌거나(403) 노트가 내려갔으면(404) 받아 둔 목록을 보이지 않는다. */
  const loadStatus = axios.isAxiosError(comments.error)
    ? comments.error.response?.status
    : undefined;
  const loadError =
    comments.isError &&
    (!comments.data || loadStatus === 403 || loadStatus === 404);

  return (
    <CommunityCommentPanel
      comments={comments.data?.comments ?? []}
      loading={comments.isPending}
      loadError={loadError}
      loadErrorStatus={loadStatus}
      refreshing={comments.isFetching}
      /* 받아 둔 목록이 있으면 다시 받기가 실패해도 목록을 남기고 한 줄로 알린다(삭제·설정 변경 뒤 다시 받기). */
      refreshFailed={comments.isError && !loadError}
      composerAccess={composerAccess}
      canManageComments={comments.data?.canManageComments === true}
      commentsEnabled={comments.data?.commentsEnabled !== false}
      settingsPending={settings.isPending}
      loginHref={loginHref}
      draft={draft}
      createPending={create.isPending}
      mutationError={
        create.isError
          ? mutationErrorMessage(create.error)
          : update.isError
            ? mutationErrorMessage(update.error)
            : deleteFailures.length > 0
              ? deleteErrorMessage(deleteFailures.at(-1)?.[1])
              : visibility.isError
                ? mutationErrorMessage(visibility.error)
                : settings.isError
                  ? mutationErrorMessage(settings.error)
                  : report.isError || blockAuthor.isError
                    ? '신고 또는 차단에 실패했어요. 잠시 뒤 다시 시도해 주세요.'
                    : null
      }
      deletingCommentIds={deleting.pendingIds}
      visibilityPendingCommentId={
        visibility.isPending ? visibility.variables.commentId : null
      }
      safetyPendingCommentId={
        report.isPending
          ? report.variables
          : blockAuthor.isPending
            ? (comments.data?.comments.find(
                (comment) =>
                  comment.safetyTarget?.blockTargetMemberId ===
                  blockAuthor.variables
              )?.id ?? null)
            : null
      }
      activeAction={activeAction}
      actionDraft={actionDraft}
      actionPending={create.isPending || update.isPending}
      onDraftChange={(value) => {
        setDraft(value);
        if (create.isError) create.reset();
      }}
      onCreate={createComment}
      onRetry={() => void comments.refetch()}
      onDelete={deleteComment}
      onStartReply={(commentId) => {
        resetMutationErrors();
        setActiveAction({ type: 'reply', commentId });
        setActionDraft('');
      }}
      onStartEdit={(commentId, content) => {
        resetMutationErrors();
        setActiveAction({ type: 'edit', commentId });
        setActionDraft(content);
      }}
      onToggleVisibility={(commentId, hidden) =>
        visibility.mutate({ commentId, hidden })
      }
      onToggleComments={(enabled) => settings.mutate(enabled)}
      onReport={(commentId) => report.mutate(commentId)}
      onBlockAuthor={(memberId) => blockAuthor.mutate(memberId)}
      onActionDraftChange={(value) => {
        setActionDraft(value);
        if (create.isError) create.reset();
        if (update.isError) update.reset();
      }}
      onSubmitAction={submitAction}
      onCancelAction={closeAction}
    />
  );
};
