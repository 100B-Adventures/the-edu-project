'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Textarea } from '@/shared/components/ui/textarea';

export type CommunityCommentView = {
  id: number;
  parentCommentId: number | null;
  authorNickname: string | null;
  authorRole: 'STUDENT' | 'TEACHER' | 'OPERATOR' | null;
  content: string;
  createdAt: string;
  deleted: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canHide: boolean;
  hiddenByOwner: boolean | null;
  mine: boolean;
  safetyTarget: {
    reportKind: 'COMMENT';
    reportTargetId: number;
    blockTargetMemberId: number;
  } | null;
};

export type CommentAction = {
  type: 'reply' | 'edit';
  commentId: number;
};

export type CommentComposerAccess =
  | 'allowed'
  | 'guest'
  | 'member-read-only'
  | 'comments-disabled';

type CommunityCommentPanelProps = {
  comments: readonly CommunityCommentView[];
  loading: boolean;
  loadError: boolean;
  /** 목록은 있는데 다시 받기에 실패했다. */
  refreshFailed?: boolean;
  /** 목록 조회가 실패한 HTTP 상태. 403·404 는 인터넷 탓이 아니라서 안내가 다르다. */
  loadErrorStatus?: number;
  /** 목록을 다시 받는 중이면 다시 받기 단추를 잠근다. */
  refreshing?: boolean;
  composerAccess: CommentComposerAccess;
  canManageComments: boolean;
  commentsEnabled: boolean;
  settingsPending: boolean;
  loginHref: string;
  draft: string;
  createPending: boolean;
  mutationError: string | null;
  deletingCommentIds: ReadonlySet<number>;
  visibilityPendingCommentId: number | null;
  safetyPendingCommentId: number | null;
  activeAction: CommentAction | null;
  actionDraft: string;
  actionPending: boolean;
  onDraftChange: (value: string) => void;
  onCreate: () => void;
  onRetry: () => void;
  onDelete?: (commentId: number) => void;
  onStartReply?: (commentId: number) => void;
  onStartEdit?: (commentId: number, content: string) => void;
  onToggleVisibility?: (commentId: number, hidden: boolean) => void;
  onToggleComments?: (enabled: boolean) => void;
  onReport?: (commentId: number) => void;
  onBlockAuthor?: (memberId: number, commentId: number) => void;
  onActionDraftChange: (value: string) => void;
  onSubmitAction: () => void;
  onCancelAction: () => void;
};

const createdAtLabel = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';

  return new Intl.DateTimeFormat('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
};

const loadErrorMessage = (status?: number) => {
  if (status === 403) return '이 노트의 댓글은 지금 볼 수 없어요.';
  if (status === 404)
    return '공개 중인 노트를 찾지 못했어요. 커뮤니티에서 다시 열어 주세요.';
  return '인터넷 연결을 확인하고 다시 불러와 주세요.';
};

export const CommunityCommentPanel = ({
  comments,
  loading,
  loadError,
  refreshFailed = false,
  loadErrorStatus,
  refreshing = false,
  composerAccess,
  canManageComments,
  commentsEnabled,
  settingsPending,
  loginHref,
  draft,
  createPending,
  mutationError,
  deletingCommentIds,
  visibilityPendingCommentId,
  safetyPendingCommentId,
  activeAction,
  actionDraft,
  actionPending,
  onDraftChange,
  onCreate,
  onRetry,
  onDelete,
  onStartReply,
  onStartEdit,
  onToggleVisibility,
  onToggleComments,
  onReport,
  onBlockAuthor,
  onActionDraftChange,
  onSubmitAction,
  onCancelAction,
}: CommunityCommentPanelProps) => {
  const trimmedDraft = draft.trim();

  return (
    <section
      aria-labelledby="community-comment-title"
      className="gap-content-gap flex min-w-0 flex-col"
    >
      <div>
        <div className="gap-inline-gap flex items-center justify-between">
          <div className="gap-inline-gap flex items-center">
            <h2
              id="community-comment-title"
              className="font-body1-heading text-text-main"
            >
              댓글
            </h2>
            {!loading && !loadError && (
              <span className="font-caption-heading text-gray-9">
                {comments.length}
              </span>
            )}
          </div>
          {!loading && !loadError && canManageComments && (
            <Button
              type="button"
              size="xsmall"
              variant="ghost"
              isLoading={settingsPending}
              loadingText="변경 중"
              onClick={() => onToggleComments?.(!commentsEnabled)}
            >
              {commentsEnabled ? '댓글 받기 끄기' : '댓글 받기 켜기'}
            </Button>
          )}
        </div>
      </div>

      <div className="gap-content-gap flex flex-col">
        {!loading && !loadError && refreshFailed && (
          <div
            className="gap-inline-gap flex flex-wrap items-center"
            role="alert"
          >
            <p className="font-caption-normal text-gray-9">
              새로 불러오지 못했어요 ·
            </p>
            <Button
              type="button"
              size="xsmall"
              variant="ghost"
              disabled={refreshing}
              onClick={onRetry}
            >
              다시 시도
            </Button>
          </div>
        )}
        {loading ? (
          <p
            className="font-body2-normal text-gray-9"
            role="status"
          >
            댓글을 불러오는 중이에요.
          </p>
        ) : loadError ? (
          <div
            className="gap-content-gap flex flex-col items-start"
            role="alert"
          >
            <div>
              <p className="font-body2-heading text-text-main">
                댓글을 불러오지 못했어요.
              </p>
              <p className="font-caption-normal text-gray-9">
                {loadErrorMessage(loadErrorStatus)}
              </p>
            </div>
            <Button
              size="small"
              disabled={refreshing}
              onClick={onRetry}
            >
              다시 불러오기
            </Button>
          </div>
        ) : comments.length === 0 ? (
          <div className="gap-inline-gap flex flex-col">
            <p className="font-body2-heading text-text-main">
              아직 댓글이 없어요.
            </p>
          </div>
        ) : (
          <ul className="gap-content-gap flex flex-col">
            {comments.map((comment) => {
              const timeLabel = createdAtLabel(comment.createdAt);
              const canDelete = comment.canDelete && Boolean(onDelete);
              const canReply =
                composerAccess === 'allowed' &&
                comment.parentCommentId === null &&
                !comment.deleted &&
                Boolean(onStartReply);
              const canEdit = comment.canEdit && Boolean(onStartEdit);
              const canHide = comment.canHide && Boolean(onToggleVisibility);
              const roleLabel =
                comment.authorRole === 'TEACHER'
                  ? '선생님'
                  : comment.authorRole === 'OPERATOR'
                    ? '운영자'
                    : null;

              return (
                <li
                  key={comment.id}
                  className="border-line-line1 gap-inline-gap flex flex-col border-b pb-4 last:border-b-0 last:pb-0"
                >
                  {comment.parentCommentId !== null && (
                    <span className="font-caption-heading text-gray-9">
                      답글
                    </span>
                  )}
                  <div className="gap-inline-gap flex items-center justify-between">
                    <div className="gap-inline-gap flex items-center">
                      <span className="font-caption-heading text-text-main">
                        {comment.authorNickname ??
                          (comment.mine ? '내 댓글' : '익명 댓글')}
                      </span>
                      {roleLabel && (
                        <span className="font-caption-heading text-primary-9">
                          {roleLabel}
                        </span>
                      )}
                      {timeLabel && (
                        <time
                          className="font-caption-normal text-gray-9"
                          dateTime={comment.createdAt}
                        >
                          {timeLabel}
                        </time>
                      )}
                    </div>
                    <div className="gap-inline-gap flex flex-wrap items-center">
                      {canReply && (
                        <Button
                          size="xsmall"
                          variant="ghost"
                          onClick={() => onStartReply?.(comment.id)}
                        >
                          답글
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          size="xsmall"
                          variant="ghost"
                          onClick={() =>
                            onStartEdit?.(comment.id, comment.content)
                          }
                        >
                          수정
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          size="xsmall"
                          variant="ghost"
                          isLoading={deletingCommentIds.has(comment.id)}
                          loadingText="삭제 중"
                          onClick={() => onDelete?.(comment.id)}
                        >
                          삭제
                        </Button>
                      )}
                      {canHide && (
                        <Button
                          size="xsmall"
                          variant="ghost"
                          isLoading={visibilityPendingCommentId === comment.id}
                          loadingText="처리 중"
                          onClick={() =>
                            onToggleVisibility?.(
                              comment.id,
                              comment.hiddenByOwner !== true
                            )
                          }
                        >
                          {comment.hiddenByOwner === true
                            ? '숨김 해제'
                            : '숨기기'}
                        </Button>
                      )}
                      {comment.safetyTarget && onReport && onBlockAuthor && (
                        <>
                          <Button
                            size="xsmall"
                            variant="ghost"
                            disabled={safetyPendingCommentId === comment.id}
                            onClick={() =>
                              onReport(comment.safetyTarget!.reportTargetId)
                            }
                          >
                            신고
                          </Button>
                          <Button
                            size="xsmall"
                            variant="ghost"
                            disabled={safetyPendingCommentId === comment.id}
                            onClick={() =>
                              onBlockAuthor(
                                comment.safetyTarget!.blockTargetMemberId,
                                comment.id
                              )
                            }
                          >
                            작성자 차단
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="font-body2-normal text-text-main whitespace-pre-wrap">
                    {comment.content}
                  </p>
                  {activeAction?.commentId === comment.id && (
                    <form
                      className="gap-inline-gap flex flex-col"
                      onSubmit={(event) => {
                        event.preventDefault();
                        onSubmitAction();
                      }}
                    >
                      <label
                        className="font-caption-heading text-text-main"
                        htmlFor={`community-comment-action-${comment.id}`}
                      >
                        {activeAction.type === 'reply'
                          ? '답글 작성'
                          : '댓글 수정'}
                      </label>
                      <Textarea
                        id={`community-comment-action-${comment.id}`}
                        value={actionDraft}
                        maxLength={500}
                        rows={3}
                        disabled={actionPending}
                        onChange={(event) =>
                          onActionDraftChange(event.target.value)
                        }
                      />
                      <div className="gap-inline-gap flex items-center justify-end">
                        <Button
                          type="button"
                          size="xsmall"
                          variant="ghost"
                          disabled={actionPending}
                          onClick={onCancelAction}
                        >
                          취소
                        </Button>
                        <Button
                          type="submit"
                          size="small"
                          disabled={actionDraft.trim().length === 0}
                          isLoading={actionPending}
                          loadingText="저장 중"
                        >
                          {activeAction.type === 'reply'
                            ? '답글 남기기'
                            : '수정 완료'}
                        </Button>
                      </div>
                      {mutationError && (
                        <p
                          className="font-caption-normal text-system-warning"
                          role="alert"
                        >
                          {mutationError}
                        </p>
                      )}
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {!loading &&
          !loadError &&
          (composerAccess === 'allowed' ? (
            <form
              className="gap-inline-gap flex flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                onCreate();
              }}
            >
              <label
                className="font-caption-heading text-text-main"
                htmlFor="community-comment-content"
              >
                이 노트에 한마디
              </label>
              <Textarea
                id="community-comment-content"
                value={draft}
                maxLength={500}
                rows={3}
                placeholder="도움받은 점이나 응원을 남겨 주세요."
                disabled={createPending}
                onChange={(event) => onDraftChange(event.target.value)}
              />
              <div className="gap-inline-gap flex items-center justify-between">
                <span className="font-caption-normal text-gray-9">
                  {draft.length}/500
                </span>
                <Button
                  type="submit"
                  size="small"
                  disabled={trimmedDraft.length === 0}
                  isLoading={createPending}
                  loadingText="등록 중"
                >
                  댓글 남기기
                </Button>
              </div>
              {mutationError && (
                <p
                  className="font-caption-normal text-system-warning"
                  role="alert"
                >
                  {mutationError}
                </p>
              )}
            </form>
          ) : (
            <div className="gap-inline-gap flex flex-col items-start">
              <p className="font-body2-normal text-gray-9">
                {composerAccess === 'comments-disabled'
                  ? '이 노트는 댓글을 받지 않고 있어요.'
                  : '프로그램 참여 학생만 댓글을 쓸 수 있어요.'}
              </p>
              {composerAccess === 'guest' && (
                <Button
                  asChild
                  size="small"
                  variant="secondary"
                >
                  <Link href={loginHref}>로그인하기</Link>
                </Button>
              )}
            </div>
          ))}
      </div>
    </section>
  );
};
