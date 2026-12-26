'use client';

import { useConceptNoteComment } from '@/features/concept-note-comment';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { isAiWaiting } from '@/features/unit-note/lib/ai-wait';
import { useQuery } from '@tanstack/react-query';

/** 그 쪽의 가장 새 판 id. 쓰기에서 저장한 판이 AI 코멘트의 대상이다(LatestVersion 과 같은 쿼리). */
export const useLatestVersionId = (pageId: number, enabled = true) => {
  const versions = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId),
    /* 선생님 화면에서는 학생용 판 목록 API 를 부르지 않는다(403). */
    enabled,
  });
  return versions.data?.at(-1)?.id ?? null;
};

/**
 * 머리 칩 'AI 핀 N' 의 N: 그 쪽 가장 새 판의 AI 코멘트가 만들어져 있으면 1, 없으면 0.
 * note_pin 의 AI 종류는 만들지 않는다. 코멘트를 요청하는 코드는 여기 없다(요청은 말풍선의 단추만).
 */
export const useAiCommentCount = (
  pageId: number,
  enabled: boolean,
  nodeId?: number
) => {
  const versionId = useLatestVersionId(pageId, enabled);
  const comment = useConceptNoteComment(
    enabled ? pageId : null,
    enabled ? versionId : null,
    {
      waiting:
        enabled && isAiWaiting([`page:${pageId}`, `node:${nodeId ?? 0}`]),
    }
  );
  return comment.data?.status === 'READY' ? 1 : 0;
};
