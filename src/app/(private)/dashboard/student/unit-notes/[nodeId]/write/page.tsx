import { notFound } from 'next/navigation';

import { NoteWritePage } from '@/features/unit-note/components/note-write/note-write-page';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

type PageProps = {
  params: Promise<{ nodeId: string }>;
  searchParams: Promise<{
    pageId?: string;
    from?: string;
    refTeachingNoteId?: string;
  }>;
};

export default async function UnitNoteWriteRoute({
  params,
  searchParams,
}: PageProps) {
  if (!isMvpHShellEnabled()) notFound();
  const [{ nodeId }, { pageId, from, refTeachingNoteId }] = await Promise.all([
    params,
    searchParams,
  ]);
  const parsedNodeId = Number(nodeId);
  // pageId 가 없으면 새 개념노트 쓰기(시안 note.write), 있으면 그 쪽을 고쳐 쓴다.
  const parsedPageId = pageId === undefined ? undefined : Number(pageId);
  if (!Number.isInteger(parsedNodeId) || parsedNodeId <= 0) notFound();
  if (
    parsedPageId !== undefined &&
    (!Number.isInteger(parsedPageId) || parsedPageId <= 0)
  )
    notFound();
  // FDD NW1: 스터디룸 수업에서 넘어오면(from=lesson) 그 수업노트를 참고 칸에 붙인다.
  const lessonRef = Number(refTeachingNoteId);
  return (
    <NoteWritePage
      // 다른 쪽으로 넘어가면 앞 쪽에서 읽은 상태가 남지 않게 새로 시작한다.
      key={`${parsedNodeId}:${parsedPageId ?? 'new'}`}
      nodeId={parsedNodeId}
      pageId={parsedPageId}
      lessonRefId={
        from === 'lesson' && Number.isInteger(lessonRef) && lessonRef > 0
          ? lessonRef
          : undefined
      }
    />
  );
}
