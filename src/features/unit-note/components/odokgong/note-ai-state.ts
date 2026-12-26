import type { ConceptNoteComment } from '@/entities/concept-note-comment';
import { useConceptNoteComment } from '@/features/concept-note-comment';
import { conceptNoteCommentErrorState } from '@/features/concept-note-comment/components/concept-note-comment-container';
import { GENERATE_COMMENT_KEY } from '@/features/concept-note-comment/hooks/use-concept-note-comment';
import { isAiWaiting } from '@/features/unit-note/lib/ai-wait';
import { useMutationState } from '@tanstack/react-query';

import { useLatestVersionId } from './note-ai-comment';

export type AiPinState =
  | {
      status: 'ready';
      comment: Extract<ConceptNoteComment, { status: 'READY' }>;
    }
  | {
      status: 'reading' | 'request' | 'retry' | 'locked';
      /** 머리 칩 글자 */
      chip: string;
      message: string;
      /** 서버가 준 남은 횟수 안내. 요청할 수 있거나 다 썼을 때만. */
      quota?: string;
      versionId: number;
    };

const READING = {
  status: 'reading',
  chip: 'AI 읽는 중',
  message: 'AI가 이 판을 읽고 있어요. 다 읽으면 종이에 AI 핀이 생겨요',
} as const;

/** 그 쪽 가장 새 판의 AI 코멘트가 지금 어느 상태인지. 저장한 판이 없으면 null. */
export const useAiPinState = (
  pageId: number,
  enabled: boolean,
  nodeId?: number
): AiPinState | null => {
  const versionId = useLatestVersionId(pageId, enabled);
  const waiting =
    enabled && isAiWaiting([`page:${pageId}`, `node:${nodeId ?? 0}`]);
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
  if (!enabled || versionId === null || !data) return null;
  if (data.status === 'READY') return { status: 'ready', comment: data };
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
          ? '오늘 AI 코멘트를 모두 사용했어요. 이 판은 선생님이 먼저 봐요'
          : '무료 AI 의견은 첫 개념노트 첫 판에서 한 번만 받을 수 있어요',
      quota: spent ? `오늘 0/${data.limit}회 남음` : undefined,
    };
  }
  const quota = `${data.period === 'KST_DAY' ? '오늘' : '무료 첫 노트'} ${data.remaining}/${data.limit}회 남음`;
  if (last?.status === 'error') {
    const failed = conceptNoteCommentErrorState(last.error);
    const retry = failed.status === 'error' && failed.retryAllowed;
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
    message: '저장한 이 판에 AI 코멘트를 요청할 수 있어요',
    quota,
  };
};
