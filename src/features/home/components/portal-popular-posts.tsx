'use client';

import Link from 'next/link';

import ColumnCard from '@/features/community/column/components/column-card';
import { ColumnListSkeleton } from '@/features/community/column/components/column-card-skeleton';
import { useColumnList } from '@/features/community/column/hooks/use-column-list';
import { PUBLIC } from '@/shared/constants';

type PublicVideoMetadata = Readonly<{
  id: string;
  title: string;
  publicUrl: string;
}>;

type PortalPopularPostsProps = Readonly<{
  videos?: readonly PublicVideoMetadata[];
}>;

/**
 * 공개 홈의 영상·칼럼 모듈. 칼럼은 승인된 column_article API를 재사용하고,
 * 영상은 실제 공개 메타데이터가 주어진 경우에만 표시한다.
 */
export function PortalPopularPosts({ videos = [] }: PortalPopularPostsProps) {
  const { data, isLoading, isError } = useColumnList({
    page: 0,
    sort: 'POPULAR',
  });

  const posts = data?.content?.slice(0, 4);

  return (
    <section
      aria-label={videos.length > 0 ? '영상과 칼럼' : '칼럼'}
      className="gap-block-gap flex flex-col"
    >
      {videos.length > 0 && (
        <div className="gap-content-gap flex flex-col">
          <h2 className="font-headline2-heading">영상</h2>
          <div className="gap-grid-gap grid min-w-0 grid-cols-1">
            {videos.map((video) => (
              <Link
                key={video.id}
                href={video.publicUrl}
                className="border-line-line1 rounded-card p-card-pad font-body1-heading text-gray-12 border bg-white"
              >
                {video.title}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="gap-content-gap flex flex-col">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-headline2-heading">칼럼</h2>
          <Link
            href={PUBLIC.BOARD.LIST}
            className="font-label-normal text-text-sub2 min-h-touch-min inline-flex items-center"
          >
            더보기 →
          </Link>
        </div>

        {isLoading && <ColumnListSkeleton />}

        {!isLoading && (isError || !posts || posts.length === 0) && (
          <div className="border-line-line1 rounded-xl border bg-white px-8 py-10 text-center">
            <p className="font-body1-heading">
              {isError ? '글을 불러오지 못했어요' : '칼럼을 준비하고 있습니다'}
            </p>
          </div>
        )}

        {!isLoading && posts && posts.length > 0 && (
          <div className="gap-grid-gap tablet:grid-cols-2 desktop:grid-cols-4 grid min-w-0 grid-cols-1">
            {posts.map((column) => (
              <ColumnCard
                key={column.id}
                column={column}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
