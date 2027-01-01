import { useEffect, useState } from 'react';

import type { ConceptNoteComment } from '@/entities/concept-note-comment';
import {
  AI_CONSENT_OFF_MESSAGE,
  useAiConsent,
  useConceptNoteComment,
} from '@/features/concept-note-comment';
import {
  CONSENT_REQUIRED_CODE,
  conceptNoteCommentErrorState,
  errorCode,
} from '@/features/concept-note-comment/components/concept-note-comment-container';
import { GENERATE_COMMENT_KEY } from '@/features/concept-note-comment/hooks/use-concept-note-comment';
import { aiWaitLeft, clearAiWait } from '@/features/unit-note/lib/ai-wait';
import { useMutationState } from '@tanstack/react-query';

import { useLatestVersionId } from './note-ai-comment';

export type AiPinState =
  | {
      status: 'ready';
      comment: Extract<ConceptNoteComment, { status: 'READY' }>;
    }
  | {
      status: 'off' | 'reading' | 'request' | 'retry' | 'locked' | 'error';
      /** 머리 칩 글자 */
      chip: string;
      message: string;
      /** 서버가 준 남은 횟수 안내. 요청할 수 있거나 다 썼을 때만. */
      quota?: string;
      versionId: number;
      /** 상태를 못 읽었을 때 다시 불러온다. */
      reload?: () => void;
    };

const READING = {
  status: 'reading',
  chip: 'AI 읽는 중',
  message: 'AI가 이 노트를 읽고 있어요. 다 읽으면 종이에 AI 핀이 생겨요',
} as const;

/** 그 쪽 가장 새 판의 AI 코멘트가 지금 어느 상태인지. 저장한 판이 없으면 null. */
export const useAiPinState = (
  pageId: number,
  enabled: boolean,
  nodeId?: number
): AiPinState | null => {
  const versionId = useLatestVersionId(pageId, enabled);
  const left = enabled
    ? aiWaitLeft([`page:${pageId}`, `node:${nodeId ?? 0}`])
    : 0;
  const waiting = left > 0;
  // 끝나는 시각. 다시 저장하면 뒤로 밀리고 그때 타이머를 새로 잡는다(100ms 단위: 그릴 때마다의 오차는 무시).
  const until = waiting ? Math.round((Date.now() + left) / 100) : 0;
  // 서버 답이 그대로면 다시 그려지지 않아 '읽는 중'이 안 풀린다: 기다림이 끝날 때 한 번 다시 그린다.
  const [, setExpired] = useState(0);
  useEffect(() => {
    if (!until) return;
    const timer = setTimeout(
      () => setExpired((n) => n + 1),
      until * 100 - Date.now() + 150
    );
    return () => clearTimeout(timer);
  }, [until]);
  const comment = useConceptNoteComment(
    enabled ? pageId : null,
    enabled ? versionId : null,
    { waiting }
  );
  const requests = useMutationState({
    filters: { mutationKey: GENERATE_COMMENT_KEY },
    select: (mutation) => ({
      status: mutation.state.status,
      error: mutation.state.error,
      variables: mutation.state.variables as
        | { pageId: number; versionId: number }
        | undefined,
    }),
  });
  const data = comment.data;
  // 이미 만든 코멘트는 꺼도 그대로 보인다. 그 밖의 상태만 동의를 본다.
  const needsConsent = enabled && !!data && data.status !== 'READY';
  const consent = useAiConsent(needsConsent);
  const consentOff = needsConsent && consent.data?.granted === false;
  // 켜도 요청할 수 없는 판(오늘 한도 소진·대상 아님)은 켜기 안내 대신 그 이유를 먼저 보인다.
  const off = consentOff && data?.retryAllowed === true;
  // 꺼진 채 저장한 판은 서버가 읽지 않는다: 켠 뒤에 '읽는 중'으로 막히지 않게 기다림을 지운다.
  useEffect(() => {
    if (consentOff) clearAiWait([`page:${pageId}`, `node:${nodeId ?? 0}`]);
  }, [consentOff, pageId, nodeId]);
  if (!enabled || versionId === null) return null;
  if (!data) {
    if (!comment.isError) return null;
    const failed = conceptNoteCommentErrorState(comment.error);
    return {
      status: 'error',
      versionId,
      chip: 'AI 다시 확인',
      message: 'message' in failed ? failed.message : '',
      reload: () => void comment.refetch(),
    };
  }
  if (data.status === 'READY') return { status: 'ready', comment: data };
  if (!consent.data) {
    if (!consent.isError) return null;
    return {
      status: 'error',
      versionId,
      chip: 'AI 다시 확인',
      message: 'AI 코멘트 설정을 확인하지 못했어요',
      reload: () => void consent.refetch(),
    };
  }
  if (off)
    return {
      status: 'off',
      versionId,
      chip: 'AI 코멘트 켜기',
      message: AI_CONSENT_OFF_MESSAGE,
    };
  const last = requests
    .filter(
      (r) =>
        r.variables?.pageId === pageId && r.variables.versionId === versionId
    )
    .at(-1);
  if (data.status === 'IN_PROGRESS' || last?.status === 'pending')
    return { ...READING, versionId };
  if (!data.retryAllowed) {
    const spent = data.period === 'KST_DAY' && data.remaining === 0;
    return {
      status: 'locked',
      versionId,
      chip: spent ? `오늘 AI ${data.limit}/${data.limit}` : 'AI 안내',
      message: spent
        ? '오늘 AI 코멘트를 다 썼어요. 내일 0시(한국 시각)부터 다시 요청할 수 있어요'
        : data.budgetPool === 'PROGRAM'
          ? '오늘 AI 코멘트를 모두 사용했어요. 이 노트는 선생님이 먼저 봐요'
          : '무료 AI 의견은 첫 개념노트를 처음 저장한 내용에만 한 번 받을 수 있어요',
      quota: spent ? `오늘 0/${data.limit}회 남음` : undefined,
    };
  }
  const quota = `${data.period === 'KST_DAY' ? '오늘' : '무료 첫 노트'} ${data.remaining}/${data.limit}회 남음`;
  // '이미 읽는 중' 거절은 실패가 아니다: 다시 조회한 상태(읽는 중·준비)를 따른다.
  if (
    last?.status === 'error' &&
    errorCode(last.error) !== 'CONCEPT_NOTE_COMMENT_IN_PROGRESS' &&
    errorCode(last.error) !== CONSENT_REQUIRED_CODE
  ) {
    const failed = conceptNoteCommentErrorState(last.error);
    // 서버가 이유를 준 거절(한도·대상 아님)은 잠그고, 생성 실패와 통신 실패는 다시 보낼 수 있다.
    const code = errorCode(last.error);
    const retry = !code || code === 'CONCEPT_NOTE_COMMENT_PROVIDER_FAILED';
    return {
      status: retry ? 'retry' : 'locked',
      versionId,
      chip: retry ? 'AI 다시 요청' : 'AI 안내',
      message: 'message' in failed ? failed.message : '',
      quota,
    };
  }
  // 저장 직후에는 서버가 스스로 요청하는 중이라 손 요청 단추를 내지 않는다.
  if (waiting) return { ...READING, versionId };
  return {
    status: 'request',
    versionId,
    chip: 'AI 코멘트 요청',
    message: '지금 저장한 노트에 AI 코멘트를 요청할 수 있어요',
    quota,
  };
};
