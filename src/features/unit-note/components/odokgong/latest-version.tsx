'use client';

import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { parseSavedHandwriting } from '@/features/unit-note/components/note-write/note-write-page';
import { exportStrokesToDataURL } from '@/shared/components/drawing';
import { useQuery } from '@tanstack/react-query';

/** 쓰기에서 '새 판 저장' 한 뒤 보기로 돌아오면 가장 새 판의 글·필기를 이 칸에서 본다(왕복 확인). */
export const LatestVersion = ({ pageId }: { pageId: number }) => {
  const versions = useQuery({
    queryKey: ['unit-note', 'page-versions', pageId],
    queryFn: () => collaborationApi.versions(pageId),
    refetchOnMount: 'always',
  });
  const latest = versions.data?.at(-1);
  const saved = parseSavedHandwriting(latest?.handwriting);
  if (!latest || !saved || (!saved.text && saved.strokes.length === 0)) {
    return null;
  }
  const image =
    saved.strokes.length > 0 && typeof document !== 'undefined'
      ? exportStrokesToDataURL(saved.strokes, { width: 800 })
      : null;

  return (
    <section
      aria-label="내가 쓴 새 판"
      data-testid="note-latest-version"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <h2 className="font-body2-heading text-text-main">
        내가 쓴 판 {latest.versionNo}
      </h2>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- 획을 캔버스로 그려 만든 data URL 이라 최적화 대상이 아니다.
        <img
          src={image}
          alt={`${latest.versionNo}판 필기`}
          className="rounded-card border-line-line1 h-auto w-full border bg-white"
        />
      )}
      {saved.text && (
        <p className="font-body2-normal text-gray-10 whitespace-pre-wrap">
          {saved.text}
        </p>
      )}
    </section>
  );
};
