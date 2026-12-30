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
    className="mt-9 flex flex-col gap-3.5"
  >
    <div className="flex items-baseline justify-between">
      <div className="gap-content-gap flex items-baseline">
        <h2 className="text-gray-12 text-odok-section font-black">커뮤니티</h2>
        <small className="text-gray-10 text-sm font-bold">이번 주 우수</small>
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
      <ul className="shell:grid-cols-3 grid grid-cols-2 gap-5">
        {items.map((item, index) => (
          // 시안 .c16: 1023 이하는 두 장(세 번째는 숨김)
          <li
            key={item.id}
            className={index === 2 ? 'shell:block hidden' : undefined}
          >
            <Link
              href={`/community/notes/${item.id}`}
              className="group block"
            >
              <span className="bg-public-note border-public-line rounded-odok-shot relative block aspect-[4/3] overflow-hidden border">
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
                  <span className="bg-orange-1 text-orange-9 rounded-control-compact absolute top-2.5 left-2.5 px-2 py-0.5 text-xs font-black">
                    {KIND_LABEL[item.noteKind]}
                  </span>
                )}
              </span>
              <b className="text-gray-12 font-odok-heavy mt-2.5 block text-[length:var(--type-hero-cta-size)] break-keep">
                {item.title}
              </b>
              <small className="text-gray-9 text-[length:var(--text-public-meta)] font-bold">
                응원 {item.cheers}
              </small>
            </Link>
          </li>
        ))}
      </ul>
    )}
  </section>
);
