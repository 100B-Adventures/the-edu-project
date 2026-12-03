'use client';

import { useEffect, useId, useState } from 'react';

import type {
  ConceptNoteCommentContent,
  ConceptNoteCommentItem,
  ConceptNoteCommentViewState,
} from '@/entities/concept-note-comment';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Bot, ChevronDown, RotateCcw } from 'lucide-react';

type ConceptNoteCommentPanelProps = {
  state: ConceptNoteCommentViewState;
  onRequest?: () => void;
  onRetry?: () => void;
  onPageSelect?: (pageNumber: number) => void;
  className?: string;
  /** 값이 0 보다 커지는 순간 펼친다(바깥 표식이 올린다). */
  openSignal?: number;
};

const CommentItems = ({
  items,
  emptyText,
  onPageSelect,
}: {
  items: ConceptNoteCommentItem[];
  emptyText?: string;
  onPageSelect?: (pageNumber: number) => void;
}) => {
  if (items.length === 0) {
    return emptyText ? (
      <p className="font-body2-normal text-gray-9">{emptyText}</p>
    ) : null;
  }

  return (
    <ul className="gap-inline-gap flex flex-col">
      {items.map((item) => (
        <li
          key={item.id}
          className="font-body2-normal text-text-main flex items-start gap-2"
        >
          <span
            aria-hidden="true"
            className="bg-gray-12 mt-2 size-1.5 shrink-0 rounded-full"
          />
          <span className="min-w-0 flex-1">{item.body}</span>
          {item.pageNumber !== undefined && (
            <Button
              variant="ghost"
              size="compact"
              className="shrink-0"
              onClick={() => onPageSelect?.(item.pageNumber as number)}
            >
              {item.pageNumber}쪽
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
};

const ReadyComment = ({
  content,
  onPageSelect,
}: {
  content: ConceptNoteCommentContent;
  onPageSelect?: (pageNumber: number) => void;
}) => (
  <div className="gap-content-gap flex flex-col">
    <p className="font-body2-heading text-text-main">{content.summary}</p>
    <section className="gap-inline-gap flex flex-col">
      <h3 className="font-caption-heading text-gray-11">잘한 점</h3>
      <CommentItems
        items={content.strengths}
        onPageSelect={onPageSelect}
      />
    </section>
    <section className="gap-inline-gap flex flex-col">
      <h3 className="font-caption-heading text-gray-11">보충이 필요한 점</h3>
      <CommentItems
        items={content.improvements}
        emptyText="이번 판에서는 따로 보충할 곳을 못 찾았어요"
        onPageSelect={onPageSelect}
      />
    </section>
    {content.references.length > 0 && (
      <section className="gap-inline-gap flex flex-col">
        <h3 className="font-caption-heading text-gray-11">참고 사항</h3>
        <CommentItems
          items={content.references}
          onPageSelect={onPageSelect}
        />
      </section>
    )}
  </div>
);

const AccessLabel = ({ state }: { state: ConceptNoteCommentViewState }) => {
  const access = state.access;
  if (!access) return null;

  return (
    <span className="font-caption-normal text-gray-9">
      {access.periodLabel} {access.remaining}/{access.limit}회 남음
    </span>
  );
};

export const ConceptNoteCommentPanel = ({
  state,
  onRequest,
  onRetry,
  onPageSelect,
  className,
  openSignal = 0,
}: ConceptNoteCommentPanelProps) => {
  const [expanded, setExpanded] = useState(false);
  // 바깥(노트 보기의 종이 위 AI 표식)이 신호를 올리면 펼친다.
  useEffect(() => {
    if (openSignal > 0) setExpanded(true);
  }, [openSignal]);
  const contentId = useId();

  return (
    <section
      className={cn('flex max-w-full flex-col items-end', className)}
      aria-label="AI 코멘트"
      data-testid="concept-note-comment"
    >
      <Button
        variant="unstyled"
        size="none"
        className="shadow-card size-touch-min flex items-center justify-center rounded-full bg-indigo-700 text-white"
        aria-expanded={expanded}
        aria-controls={contentId}
        aria-label={expanded ? 'AI 코멘트 접기' : 'AI 코멘트 펼치기'}
        onClick={() => setExpanded((value) => !value)}
      >
        <Bot
          aria-hidden="true"
          className="size-5"
        />
      </Button>

      {expanded && (
        <div
          id={contentId}
          className="border-gray-4 bg-gray-1 rounded-card p-card-pad gap-content-gap mt-inline-gap shadow-card flex w-full max-w-120 flex-col border"
        >
          <header className="gap-inline-gap flex flex-wrap items-center justify-between">
            <div className="gap-inline-gap flex items-center">
              <span className="font-caption-heading rounded-pill bg-indigo-700 px-2 py-1 text-white">
                AI
              </span>
              <h2 className="font-body2-heading text-text-main">AI 코멘트</h2>
            </div>
            <AccessLabel state={state} />
          </header>

          <p className="font-caption-normal text-gray-9">
            AI가 읽고 쓴 의견이라 틀릴 수 있어요.
          </p>

          {state.status === 'loading' && (
            <div
              className="gap-inline-gap flex items-center"
              role="status"
            >
              <span
                aria-hidden="true"
                className="border-gray-4 border-t-gray-12 size-5 animate-spin rounded-full border-2"
              />
              <p className="font-body2-normal text-gray-10">AI가 읽는 중</p>
            </div>
          )}

          {state.status === 'ready' && (
            <ReadyComment
              content={state.content}
              onPageSelect={onPageSelect}
            />
          )}

          {state.status === 'not-generated' && (
            <div className="gap-content-gap flex flex-col">
              <p className="font-body2-heading text-text-main">
                {state.message}
              </p>
              {onRequest && (
                <Button
                  variant="outlined"
                  className="self-start"
                  onClick={onRequest}
                >
                  AI 코멘트 요청
                </Button>
              )}
            </div>
          )}

          {state.status === 'in-progress' && (
            <div
              className="gap-inline-gap flex items-center"
              role="status"
            >
              <span
                aria-hidden="true"
                className="border-gray-4 border-t-gray-12 size-5 animate-spin rounded-full border-2"
              />
              <p className="font-body2-normal text-gray-10">{state.message}</p>
            </div>
          )}

          {(state.status === 'error' || state.status === 'unavailable') && (
            <div
              className="gap-content-gap flex flex-col"
              role="alert"
            >
              <p className="font-body2-heading text-text-main">
                {state.message}
              </p>
              {state.status === 'error' && state.retryAllowed && onRetry && (
                <Button
                  variant="outlined"
                  className="self-start"
                  onClick={onRetry}
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="mr-2 size-4"
                  />
                  다시 요청
                </Button>
              )}
            </div>
          )}

          <Button
            variant="ghost"
            size="compact"
            className="self-end"
            onClick={() => setExpanded(false)}
          >
            접기
            <ChevronDown
              aria-hidden="true"
              className="ml-1 size-4"
            />
          </Button>
        </div>
      )}
    </section>
  );
};
