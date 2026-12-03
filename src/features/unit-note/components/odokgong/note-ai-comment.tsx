'use client';

import { useEffect, useRef } from 'react';

import Link from 'next/link';

import {
  ConceptNoteCommentContainer,
  useConceptNoteComment,
} from '@/features/concept-note-comment';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { isAiWaiting } from '@/features/unit-note/lib/ai-wait';
import { Button } from '@/shared/components/ui/button';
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
 * note_pin 의 AI 종류는 만들지 않는다. 코멘트를 요청하는 코드도 여기엔 없다(요청은 패널의 버튼만).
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

/** 노트 보기의 AI 코멘트 접힌 표식(AC-48d). 펼치면 요약·잘한 점·보충·참고, 없으면 기존 '요청' 버튼. */
export const NoteAiComment = ({
  pageId,
  nodeId,
  openSignal = 0,
}: {
  pageId: number;
  nodeId: number;
  /** 종이 위 AI 표식을 누를 때마다 오른다: 카드를 펼치고 그 자리로 내려간다. */
  openSignal?: number;
}) => {
  const versionId = useLatestVersionId(pageId);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (openSignal === 0) return;
    const frame = requestAnimationFrame(() =>
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
    return () => cancelAnimationFrame(frame);
  }, [openSignal]);
  if (versionId === null) return null;
  const waiting = isAiWaiting([`page:${pageId}`, `node:${nodeId}`]);
  return (
    <div
      ref={ref}
      data-testid="note-ai-comment"
    >
      <ConceptNoteCommentContainer
        pageId={pageId}
        versionId={versionId}
        waiting={waiting}
        openSignal={openSignal}
      />
    </div>
  );
};

/** 저장한 가장 새 판의 개념 후보 확인(keyword-map). 쓰기 화면에 있던 링크를 노트 보기로 옮겼다. */
export const NoteKeywordMapLink = ({ pageId }: { pageId: number }) => {
  const versionId = useLatestVersionId(pageId);
  if (versionId === null) return null;
  return (
    <Link
      data-testid="note-keyword-map-link"
      href={`/learning/keyword-map?pageId=${pageId}&versionId=${versionId}`}
      className="text-orange-8 min-h-touch-min flex w-fit items-center text-sm font-bold underline"
    >
      이 판의 개념 후보 확인
    </Link>
  );
};

/**
 * 종이 오른쪽 위 고정 'AI' 표식(시안 .ai-mark). AI 코멘트에는 종이 위 좌표가 없어 위치는 늘 같은 자리다.
 * 코멘트가 만들어졌거나 만들어지는 중일 때만 보이고, 누르면 그 아래 AI 코멘트 카드로 내려간다.
 */
export const NoteAiMarker = ({
  pageId,
  nodeId,
  onOpen,
}: {
  pageId: number;
  nodeId: number;
  onOpen: () => void;
}) => {
  const ready = useAiCommentCount(pageId, true, nodeId) > 0;
  const waiting = isAiWaiting([`page:${pageId}`, `node:${nodeId}`]);
  if (!ready && !waiting) return null;
  return (
    <Button
      type="button"
      variant="unstyled"
      data-testid="note-ai-marker"
      aria-label={ready ? 'AI 코멘트 보기' : 'AI 코멘트 생성 중'}
      onClick={onOpen}
      className="bg-orange-9 rounded-pill font-label-heading min-h-touch-min min-w-touch-min absolute top-3 right-3 z-10 px-3 text-white"
    >
      {ready ? 'AI' : 'AI…'}
    </Button>
  );
};
