import Link from 'next/link';

import type { FeedItem } from '@/features/mvp-h-slice3/model/types';
import { PUBLIC } from '@/shared/constants';

const KIND_LABEL = { CONCEPT: '개념', SOLUTION: '풀이' } as const;

/**
 * 시안 home.html `.cm16`: 커뮤니티 "이번 주 우수" 노트 세 칸(그림·종류 칩·제목).
 * 데이터는 공개 피드의 우수 노트(`/api/public/feed`)이고, 0건이면 칸을 지우지 않고 한 줄 빈 상태를 보인다.
 */
export const HomeBestNotes = ({
  items,
  loaded,
}: {
  items: readonly FeedItem[];
  loaded: boolean;
}) => (
  <section
    aria-label="커뮤니티 이번 주 우수"
    data-testid="home-best-notes"
    className="gap-content-gap flex flex-col"
  >
    <div className="flex items-baseline justify-between">
      <div className="gap-content-gap flex items-baseline">
        <h2 className="font-headline2-heading text-text-main">커뮤니티</h2>
        <small className="font-body2-heading text-gray-10">이번 주 우수</small>
      </div>
      <Link
        href={PUBLIC.COMMUNITY.BASE}
        className="min-h-touch-min min-w-touch-min font-label-heading text-gray-12 inline-flex items-center justify-center"
      >
        더 보기
      </Link>
    </div>
    {items.length === 0 ? (
      <p
        data-testid="home-best-notes-empty"
        className="border-line-line1 rounded-card p-card-pad font-body2-normal text-gray-9 border bg-white"
      >
        {loaded ? '아직 없어요' : '불러오는 중이에요'}
      </p>
    ) : (
      <ul className="gap-grid-gap tablet:grid-cols-3 grid grid-cols-1">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={`/community/notes/${item.id}`}
              className="group block"
            >
              <span className="bg-gray-1 rounded-card relative block aspect-[3/4] overflow-hidden">
                {item.redactedImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- 공개 노트 그림은 서버가 주는 presigned URL이라 호스트가 동적이다.
                  <img
                    src={item.redactedImageUrl}
                    alt={`${item.title} 노트`}
                    data-testid="home-best-note-image"
                    loading="lazy"
                    className="size-full object-cover object-left-top"
                  />
                )}
                {item.noteKind && (
                  <span className="font-caption-heading text-gray-10 rounded-pill absolute top-3.5 left-3.5 bg-white/95 px-2.5 py-0.5">
                    {KIND_LABEL[item.noteKind]}
                  </span>
                )}
              </span>
              <b className="font-body2-heading text-text-main mt-2.5 block break-keep">
                {item.title}
              </b>
              <small className="font-caption-normal text-gray-9">
                응원 {item.cheers}
              </small>
            </Link>
          </li>
        ))}
      </ul>
    )}
  </section>
);
