'use client';

import type {
  ConceptNoteComment,
  ConceptNoteCommentAccess,
  ConceptNoteCommentViewState,
} from '@/entities/concept-note-comment';
import axios from 'axios';

import { useAiConsent } from '../hooks/use-ai-consent';
import {
  useConceptNoteComment,
  useGenerateConceptNoteComment,
} from '../hooks/use-concept-note-comment';
import { ConceptNoteCommentPanel } from './concept-note-comment-panel';

type ErrorPayload = {
  code?: string;
  errorCode?: string;
  data?: { code?: string; errorCode?: string };
};

export const errorCode = (error: unknown) => {
  if (!axios.isAxiosError(error)) return '';
  const payload = error.response?.data as ErrorPayload | undefined;
  return (
    payload?.errorCode ??
    payload?.code ??
    payload?.data?.errorCode ??
    payload?.data?.code ??
    ''
  );
};

const toContent = (
  comment: Extract<ConceptNoteComment, { status: 'READY' }>
) => ({
  summary: comment.summary,
  strengths: comment.strengths.map((body, index) => ({
    id: `strength-${index}`,
    body,
  })),
  improvements: comment.improvements.map((body, index) => ({
    id: `improvement-${index}`,
    body,
  })),
  references: comment.references.map((body, index) => ({
    id: `reference-${index}`,
    body,
  })),
});

const toAccess = (comment: ConceptNoteComment): ConceptNoteCommentAccess => ({
  remaining: comment.remaining,
  limit: comment.limit,
  periodLabel:
    comment.period === 'ACCOUNT_FIRST_NOTE' ? '무료 첫 노트' : '오늘',
});

/** 동의가 꺼져 거절된 요청. 화면 상태는 다시 읽은 동의 값이 정하므로 실패로 그리지 않는다. */
export const CONSENT_REQUIRED_CODE = 'CONCEPT_NOTE_COMMENT_CONSENT_REQUIRED';

export const conceptNoteCommentErrorState = (
  error: unknown,
  access?: ConceptNoteCommentAccess
): ConceptNoteCommentViewState => {
  switch (errorCode(error)) {
    case 'CONCEPT_NOTE_COMMENT_PROVIDER_FAILED':
      return {
        status: 'error',
        message: 'AI 코멘트를 만들지 못했어요',
        retryAllowed: true,
        access,
      };
    case 'CONCEPT_NOTE_COMMENT_IN_PROGRESS':
      return {
        status: 'unavailable',
        message: 'AI가 이 노트를 읽고 있어요. 잠시 뒤 다시 열어 주세요',
        access,
      };
    case 'CONCEPT_NOTE_COMMENT_DAILY_LIMIT':
      return {
        status: 'unavailable',
        message: '오늘 AI 코멘트 3번을 다 썼어요. 이 노트는 선생님이 먼저 봐요',
        access,
      };
    case 'CONCEPT_NOTE_COMMENT_FREE_NOT_ELIGIBLE':
      return {
        status: 'unavailable',
        message:
          '무료 AI 의견은 첫 개념노트를 처음 저장했을 때 한 번만 받을 수 있어요',
        access,
      };
    case 'CONCEPT_NOTE_COMMENT_MEDIA_UNAVAILABLE':
      return {
        status: 'unavailable',
        message: 'AI가 읽을 수 있는 노트 이미지가 없어요',
        access,
      };
    case 'CONCEPT_NOTE_COMMENT_FREE_MONTHLY_BUDGET_EXHAUSTED':
      return {
        status: 'unavailable',
        message:
          '이번 달 무료 AI 코멘트를 모두 사용했어요. 다음 달에 다시 요청해 주세요',
        access,
      };
    case 'CONCEPT_NOTE_COMMENT_PROGRAM_MONTHLY_BUDGET_EXHAUSTED':
      return {
        status: 'unavailable',
        message:
          '이번 달 프로그램 AI 코멘트를 모두 사용했어요. 이 노트는 선생님이 먼저 봐요',
        access,
      };
    default:
      return {
        status: 'unavailable',
        message: 'AI 코멘트를 불러오지 못했어요',
        access,
      };
  }
};

const toViewState = (
  comment: ConceptNoteComment,
  waiting = false
): ConceptNoteCommentViewState => {
  const access = toAccess(comment);
  if (comment.status === 'READY') {
    return { status: 'ready', content: toContent(comment), access };
  }
  if (comment.status === 'IN_PROGRESS') {
    return {
      status: 'in-progress',
      message: 'AI가 이 노트를 읽고 있어요',
      access,
    };
  }
  if (waiting && comment.status === 'NOT_GENERATED') {
    return {
      status: 'in-progress',
      message: 'AI가 이 노트를 읽고 있어요',
      access,
    };
  }
  if (comment.retryAllowed) {
    return {
      status: 'not-generated',
      message: '저장한 노트에 AI 코멘트를 요청할 수 있어요',
      access,
    };
  }
  return {
    status: 'unavailable',
    message:
      comment.budgetPool === 'PROGRAM'
        ? '오늘 AI 코멘트를 모두 사용했어요. 이 노트는 선생님이 먼저 봐요'
        : '무료 AI 의견은 첫 개념노트를 처음 저장했을 때 한 번만 받을 수 있어요',
    access,
  };
};

export type ConceptNoteCommentContainerProps = {
  pageId: number;
  versionId: number;
  onPageSelect?: (pageNumber: number) => void;
  /** 방금 저장·업로드해서 서버가 자동으로 요청한 직후면 true: '읽는 중'으로 보이고 결과가 나올 때까지 다시 본다. */
  waiting?: boolean;
  /** 값이 오르면 코멘트 카드를 펼친다. */
};

export const ConceptNoteCommentContainer = ({
  pageId,
  versionId,
  onPageSelect,
  waiting = false,
}: ConceptNoteCommentContainerProps) => {
  const comment = useConceptNoteComment(pageId, versionId, { waiting });
  const generate = useGenerateConceptNoteComment();
  const access = comment.data ? toAccess(comment.data) : undefined;

  // 이미 만든 코멘트는 꺼도 그대로 보인다. 그 밖의 상태만 동의를 본다.
  const needsConsent = !!comment.data && comment.data.status !== 'READY';
  const consent = useAiConsent(needsConsent);

  const state: ConceptNoteCommentViewState =
    needsConsent && !consent.data
      ? consent.isError
        ? {
            status: 'unavailable',
            message: 'AI 코멘트 설정을 확인하지 못했어요',
            access,
          }
        : { status: 'loading', access }
      : // 켜도 요청할 수 없는 판(한도 소진·대상 아님)은 켜기 안내 대신 아래에서 그 이유를 보인다.
        needsConsent && !consent.data?.granted && comment.data?.retryAllowed
        ? { status: 'consent-off', access }
        : generate.isPending
          ? { status: 'loading', access }
          : generate.isError &&
              errorCode(generate.error) !== CONSENT_REQUIRED_CODE
            ? conceptNoteCommentErrorState(generate.error, access)
            : comment.data
              ? toViewState(comment.data, waiting)
              : comment.isPending
                ? { status: 'loading' }
                : conceptNoteCommentErrorState(comment.error);

  return (
    <ConceptNoteCommentPanel
      state={state}
      onPageSelect={onPageSelect}
      onRequest={
        state.status === 'not-generated'
          ? () => generate.mutate({ pageId, versionId })
          : undefined
      }
      onRetry={
        state.status === 'error' && state.retryAllowed
          ? () => generate.mutate({ pageId, versionId })
          : undefined
      }
    />
  );
};
