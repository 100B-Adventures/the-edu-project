import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { NoteViewer } from '@/features/unit-note/components/odokgong/note-viewer';
import { UnitNoteRoom } from '@/features/unit-note/components/unit-note-room';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export const metadata: Metadata = {
  title: '단권화 방 | 대치동',
  description: '개념별 판서, 내 노트, 관련 문제를 모아보는 단권화 방',
};

type StudentUnitNoteRoomPageProps = {
  params: Promise<{ nodeId: string }>;
  searchParams?: Promise<{
    pageId?: string | string[];
    pinId?: string | string[];
    pins?: string | string[];
  }>;
};

const StudentUnitNoteRoomPage = async ({
  params,
  searchParams,
}: StudentUnitNoteRoomPageProps) => {
  const { nodeId } = await params;
  const parsedNodeId = Number(nodeId);
  const query = await searchParams;
  const requestedPageId = query?.pageId;
  const requestedPinId = query?.pinId;
  const initialPinId =
    typeof requestedPinId === 'string' && /^\d+$/.test(requestedPinId)
      ? Number(requestedPinId)
      : undefined;
  const initialPinsOpen = query?.pins === 'open';
  const parsedPageId =
    typeof requestedPageId === 'string' && /^\d+$/.test(requestedPageId)
      ? Number(requestedPageId)
      : undefined;
  const selectedPageId =
    parsedPageId !== undefined &&
    Number.isSafeInteger(parsedPageId) &&
    parsedPageId > 0
      ? parsedPageId
      : undefined;

  if (!Number.isInteger(parsedNodeId) || parsedNodeId <= 0) {
    notFound();
  }

  // mvp-h shell: 켜면 노트 보기(쪽 + 오른쪽 패널), 끄면 기존 단권화 방 그대로.
  return isMvpHShellEnabled() ? (
    <NoteViewer
      nodeId={parsedNodeId}
      initialPinId={initialPinId}
      initialPinsOpen={initialPinsOpen}
      initialPageId={selectedPageId}
    />
  ) : (
    <UnitNoteRoom
      rootNodeId={parsedNodeId}
      selectedPageId={selectedPageId}
    />
  );
};

export default StudentUnitNoteRoomPage;
