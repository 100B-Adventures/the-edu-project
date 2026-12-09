import { notFound } from 'next/navigation';

import { NoteWritePage } from '@/features/unit-note/components/note-write/note-write-page';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

type PageProps = {
  params: Promise<{ nodeId: string }>;
  searchParams: Promise<{ pageId?: string }>;
};

export default async function UnitNoteWriteRoute({ params, searchParams }: PageProps) {
  if (!isMvpHShellEnabled()) notFound();
  const [{ nodeId }, { pageId }] = await Promise.all([params, searchParams]);
  const parsedNodeId = Number(nodeId);
  // pageId 가 없으면 새 개념노트 쓰기(시안 note.write), 있으면 그 쪽을 고쳐 쓴다.
  const parsedPageId = pageId === undefined ? undefined : Number(pageId);
  if (!Number.isInteger(parsedNodeId) || parsedNodeId <= 0) notFound();
  if (parsedPageId !== undefined && (!Number.isInteger(parsedPageId) || parsedPageId <= 0)) notFound();
  return <NoteWritePage nodeId={parsedNodeId} pageId={parsedPageId} />;
}
