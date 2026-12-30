'use client';

import Link from 'next/link';

import { useColumnList } from '@/features/community/column/hooks/use-column-list';
import { SectionTitle } from '@/shared/components/ui/page-title';
import { PUBLIC } from '@/shared/constants';
import { cn } from '@/shared/lib';

/** "2026-11-18T10:00:00" → "2026.11.18". 읽지 못하면 빈 글자. */
export const formatColumnDate = (iso: string | null | undefined) => {
  const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return match ? `${match[1]}.${match[2]}.${match[3]}` : '';
};

/**
 * 공개 홈 칼럼 목록(시안 home.html `.cols`): 사진 없이 날짜 + 제목 한 줄씩 네 줄.
 * 칼럼 API 를 재사용한다. 0건·오류면 한 줄 안내만 둔다.
 */
export const HomeColumnList = ({
  beside = true,
}: {
  /** 왼쪽에 영상 칸이 있으면 true. 없으면 들여쓰지 않는다. */
  beside?: boolean;
}) => {
  const { data, isLoading, isError, refetch } = useColumnList({
    page: 0,
    sort: 'LATEST',
  });
  const posts = data?.content?.slice(0, 4) ?? [];
  return (
    <section
      aria-label="칼럼"
      data-testid="home-columns"
      className={cn(
        'gap-content-gap flex flex-col pt-7',
        beside && 'shell:pl-7'
      )}
    >
      <div className="flex items-baseline justify-between">
        <SectionTitle className="max-shell:text-odok-section">
          칼럼
        </SectionTitle>
        <Link
          href={PUBLIC.COMMUNITY.COLUMN.LIST}
          className="min-h-touch-min min-w-touch-min font-label-heading text-gray-12 inline-flex items-center justify-center"
        >
          더 보기
        </Link>
      </div>
      {isLoading ? (
        <p className="font-body2-normal text-gray-9">불러오는 중이에요</p>
      ) : isError ? (
        <p
          role="alert"
          className="font-body2-normal text-gray-9"
        >
          불러오지 못했어요 ·{' '}
          <button
            type="button"
            onClick={() => void refetch()}
            className="min-h-touch-min min-w-touch-min text-orange-10 font-body2-heading inline-flex items-center justify-center underline"
          >
            다시
          </button>
        </p>
      ) : posts.length === 0 ? (
        <p className="font-body2-normal text-gray-9">칼럼을 준비하고 있어요</p>
      ) : (
        <ul>
          {posts.map((post) => (
            <li key={post.id}>
              <Link
                href={PUBLIC.COMMUNITY.COLUMN.DETAIL(post.id)}
                className="border-line-line1 min-h-touch-min gap-content-gap grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline border-b py-3"
              >
                <time className="font-caption-normal text-gray-9">
                  {formatColumnDate(post.regDate)}
                </time>
                <b className="font-body2-heading text-text-main break-keep">
                  {post.title}
                </b>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
