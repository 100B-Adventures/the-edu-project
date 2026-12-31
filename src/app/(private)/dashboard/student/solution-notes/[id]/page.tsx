import { notFound } from 'next/navigation';

import { SolutionNoteView } from '@/features/solution-note/components/solution-note-view';
import { isMvpHSliceEnabled } from '@/shared/lib/mvp-h-slice';

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ versionNo?: string; pinId?: string }>;
};

/** 주소의 번호. 1 이상 정수가 아니면 없는 것으로 본다. */
const positive = (value?: string) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

export default async function SolutionNotePage({
  params,
  searchParams,
}: PageProps) {
  // 기능 플래그가 꺼져 있으면 새 URL 도 열지 않는다(N-1).
  if (!isMvpHSliceEnabled()) notFound();
  const { id } = await params;
  const query = await searchParams;
  return (
    <SolutionNoteView
      solutionNoteId={Number(id)}
      linkVersionNo={positive(query?.versionNo)}
      linkPinId={positive(query?.pinId)}
    />
  );
}
