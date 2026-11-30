import Link from 'next/link';

import { Trophy } from 'lucide-react';

import { formatWeekRange, pickBestWeek } from '../../model/best-week';
import type { FeedItem } from '../../model/types';
import { FeedNoteMedia, noteKindLabel } from './feed-note-media';

const aliasOf = (item: FeedItem) => item.authorAlias?.trim() || '익명';

/**
 * "이번 주 우수" 띠. 제목 + 주 범위, 카드 3장(휴대폰은 가로로 넘김, 태블릿부터 3열).
 * bestWeekOf 가 있는 노트가 하나도 없으면 DOM 을 그리지 않는다(빈 띠 금지).
 * 학년은 O-8 로 그리지 않는다.
 */
export const BestWeekBand = ({ items }: { items: FeedItem[] }) => {
  const best = pickBestWeek(items);
  if (!best) return null;
  const range = formatWeekRange(best.weekOf);
  return (
    <section
      aria-label="이번 주 우수 노트"
      className="gap-content-gap flex flex-col"
      data-testid="feed-best-band"
    >
      <div className="gap-inline-gap flex items-center">
        <Trophy
          aria-hidden
          className="text-orange-9 size-5"
        />
        <h2 className="font-body1-heading text-text-main">이번 주 우수</h2>
        {range && (
          <span className="font-caption-normal text-gray-9">{range}</span>
        )}
      </div>
      <ul className="gap-block-gap feed-m:grid feed-m:grid-cols-3 feed-m:overflow-visible flex snap-x overflow-x-auto">
        {best.items.map((item) => (
          <li
            key={item.id}
            className="feed-m:w-auto w-feed-best-card shrink-0 snap-start"
            data-testid="feed-best-card"
          >
            <Link
              href={`/community/notes/${item.id}`}
              aria-label={`${item.title} 이번 주 우수 노트`}
              className="gap-inline-gap flex flex-col"
            >
              <FeedNoteMedia
                item={item}
                ratioClass="aspect-[4/3] rounded-card border border-line-line1"
                badgeLabel={noteKindLabel(item)}
                showFix
              />
              <b className="font-body2-heading text-text-main truncate">
                {item.title}
              </b>
              <span className="font-caption-normal text-gray-9 truncate">
                {aliasOf(item)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
