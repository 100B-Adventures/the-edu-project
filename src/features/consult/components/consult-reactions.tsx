'use client';

import { useState } from 'react';
import { toast } from 'react-toastify';

import Link from 'next/link';

import {
  CONSULTATION_REPORT_REASONS,
  ConsultationComment,
} from '@/entities/consultation-lead';
import { LoginPromptDialog } from '@/features/mvp-h-slice3/components/community/login-prompt-dialog';
import { useSession } from '@/providers/session/session-context';
import { Button, RadioGroup, Textarea } from '@/shared/components/ui';
import { Dialog } from '@/shared/components/ui/dialog';
import { PUBLIC } from '@/shared/constants';
import { usePendingIds } from '@/shared/hooks/use-pending-ids';
import { Flag, Heart, MessageCircle, Send, Trash2 } from 'lucide-react';

import { useConsultReactions } from '../hooks/use-consult-reactions';

type ReportTarget = { commentId?: number } | null;

const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));

const ReportDialog = ({
  target,
  pending,
  onClose,
  onSubmit,
}: {
  target: ReportTarget;
  pending: boolean;
  onClose: () => void;
  onSubmit: (reason: string, detail: string) => void;
}) => {
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const needDetail = reason === 'OTHER' && !detail.trim();
  return (
    <Dialog
      isOpen={target !== null}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Content className="gap-block-gap w-120 max-w-[calc(100%-2rem)]">
        <Dialog.Header>
          <Dialog.Title>
            {target?.commentId == null ? '이 글 신고하기' : '이 댓글 신고하기'}
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            선생님이 확인하고 필요하면 내려요. 신고한 사람은 알리지 않아요.
          </Dialog.Description>
        </Dialog.Header>
        <RadioGroup
          value={reason}
          onValueChange={setReason}
          className="gap-3"
        >
          {CONSULTATION_REPORT_REASONS.map(([value, label]) => (
            <RadioGroup.Option
              key={value}
              value={value}
            >
              {label}
            </RadioGroup.Option>
          ))}
        </RadioGroup>
        {reason === 'OTHER' && (
          <Textarea
            rows={3}
            maxLength={500}
            placeholder="어떤 점이 문제인지 적어 주세요"
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
          />
        )}
        <Dialog.Footer>
          <Button
            variant="outlined"
            onClick={onClose}
          >
            닫기
          </Button>
          <Button
            disabled={!reason || needDetail || pending}
            onClick={() => onSubmit(reason, detail)}
          >
            {pending ? '보내는 중' : '신고하기'}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
};

const CommentRow = ({
  comment,
  loggedIn,
  onDelete,
  deleting,
  onReport,
  onHide,
}: {
  comment: ConsultationComment;
  loggedIn: boolean;
  onDelete: () => void;
  deleting: boolean;
  onReport: () => void;
  onHide: () => void;
}) => (
  <li
    className="flex gap-3"
    data-testid="consult-comment"
  >
    <span
      className="bg-gray-2 text-gray-9 font-caption-heading flex size-8 shrink-0 items-center justify-center rounded-full"
      aria-hidden
    >
      {comment.authorLabel.slice(0, 1)}
    </span>
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="font-body2-heading">
        {comment.authorLabel}
        {comment.staff && (
          <span className="font-caption-normal text-key-color-primary ml-1.5">
            선생님
          </span>
        )}
        <span className="font-caption-normal text-text-sub2 ml-1.5">
          {timeLabel(comment.createdAt)}
        </span>
        {comment.hidden && (
          <span className="font-caption-heading text-system-warning ml-1.5">
            숨김
          </span>
        )}
      </span>
      <p className="font-body2-normal text-text-main whitespace-pre-line">
        {comment.content}
      </p>
      <span className="font-caption-normal text-text-sub2 flex gap-3">
        {comment.canDelete && (
          <Button
            variant="ghost"
            size="compact"
            onClick={onDelete}
            disabled={deleting}
            aria-label="내 댓글 지우기"
          >
            <Trash2
              className="size-3.5"
              aria-hidden
            />
            지우기
          </Button>
        )}
        {!comment.mine && loggedIn && (
          <Button
            variant="ghost"
            size="compact"
            onClick={onReport}
            aria-label="댓글 신고"
          >
            <Flag
              className="size-3.5"
              aria-hidden
            />
          </Button>
        )}
        {comment.canHide && (
          <Button
            variant="ghost"
            size="compact"
            onClick={onHide}
          >
            {comment.hidden ? '숨김 풀기' : '숨기기'}
          </Button>
        )}
      </span>
    </div>
  </li>
);

/**
 * 공개 글 아래 반응(시안 H6 '고민상담 답변 글 반응'): 도움이 됐어요 N, 댓글 N, 댓글 목록, 댓글 입력.
 * 비로그인은 수만 보이고 누르면 로그인 안내가 뜬다. 신고는 로그인 회원이 글·댓글에 한다.
 */
export function ConsultReactions({ caseId }: { caseId: number }) {
  const { status } = useSession();
  const loggedIn = status === 'authenticated';
  const {
    reactions,
    comments,
    like,
    addComment,
    deleteComment,
    hideComment,
    report,
  } = useConsultReactions(caseId, loggedIn);
  const [prompt, setPrompt] = useState<'좋아요' | '댓글' | '신고' | null>(null);
  const [draft, setDraft] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget>(null);
  const deletingComments = usePendingIds<number>();

  const data = reactions.data;
  const liked = data?.likedByMe === true;
  const here = PUBLIC.CONSULT.CASE_DETAIL(caseId);

  const onLike = () => {
    if (!loggedIn) return setPrompt('좋아요');
    like.mutate(!liked);
  };

  const onSend = () => {
    const content = draft.trim();
    if (!content) return;
    addComment.mutate(content, {
      onSuccess: () => setDraft(''),
      onError: () =>
        toast.error('댓글을 올리지 못했어요. 잠시 뒤 다시 해 주세요.'),
    });
  };

  const onReport = (reason: string, detail: string) => {
    report.mutate(
      {
        commentId: reportTarget?.commentId,
        reason,
        detail: detail || undefined,
      },
      {
        onSuccess: (result) => {
          toast.success(
            result.duplicate ? '이미 신고하셨어요.' : '신고를 받았어요.'
          );
          setReportTarget(null);
        },
        onError: () => toast.error('신고를 보내지 못했어요.'),
      }
    );
  };

  return (
    <section
      className="border-line-line1 gap-content-gap flex flex-col border-t pt-6"
      aria-label="반응"
      data-testid="consult-reactions"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={liked ? 'primary' : 'outlined'}
          size="small"
          aria-pressed={liked}
          disabled={like.isPending}
          onClick={onLike}
        >
          <Heart
            className="size-4"
            aria-hidden
          />
          도움이 됐어요 {data?.likeCount ?? 0}
        </Button>
        <span className="font-body2-normal text-text-sub2 flex items-center gap-1">
          <MessageCircle
            className="size-3.5"
            aria-hidden
          />
          댓글 {data?.commentCount ?? 0}
        </span>
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="compact"
          onClick={() => (loggedIn ? setReportTarget({}) : setPrompt('신고'))}
          aria-label="글 신고"
        >
          <Flag
            className="size-3.5"
            aria-hidden
          />
        </Button>
      </div>

      {comments.isError ? (
        <p className="font-body2-normal text-text-sub2">
          댓글을 불러오지 못했어요.
        </p>
      ) : (
        <ul className="gap-block-gap flex flex-col">
          {(comments.data ?? []).map((comment) => (
            <CommentRow
              key={comment.commentId}
              comment={comment}
              loggedIn={loggedIn}
              onDelete={() =>
                void deletingComments.run(comment.commentId, () =>
                  deleteComment.mutateAsync(comment.commentId)
                )
              }
              deleting={deletingComments.pendingIds.has(comment.commentId)}
              onReport={() => setReportTarget({ commentId: comment.commentId })}
              onHide={() =>
                hideComment.mutate({
                  commentId: comment.commentId,
                  hidden: !comment.hidden,
                })
              }
            />
          ))}
        </ul>
      )}

      {loggedIn ? (
        <div className="flex flex-col gap-2">
          <Textarea
            rows={2}
            maxLength={500}
            aria-label="댓글 쓰기"
            placeholder="따뜻한 한마디를 남겨 주세요"
            value={draft}
            // 오프라인이면 저장이 대기 상태로 남는다. disabled 대신 readOnly 로 두어 쓴 글을 읽고 복사할 수 있게 한다.
            readOnly={addComment.isPending}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button
            size="small"
            className="self-end"
            disabled={!draft.trim() || addComment.isPending}
            onClick={onSend}
          >
            <Send
              className="size-4"
              aria-hidden
            />
            올리기
          </Button>
        </div>
      ) : (
        <Button
          variant="outlined"
          asChild
          className="justify-start"
        >
          <Link
            href={`${PUBLIC.CORE.LOGIN}?redirect=${encodeURIComponent(here)}`}
          >
            <MessageCircle
              className="size-4"
              aria-hidden
            />
            로그인하고 댓글 쓰기
          </Link>
        </Button>
      )}

      <LoginPromptDialog
        open={prompt !== null}
        action={prompt ?? '좋아요'}
        redirectTo={here}
        onClose={() => setPrompt(null)}
      />
      <ReportDialog
        key={reportTarget?.commentId ?? 'case'}
        target={reportTarget}
        pending={report.isPending}
        onClose={() => setReportTarget(null)}
        onSubmit={onReport}
      />
    </section>
  );
}
