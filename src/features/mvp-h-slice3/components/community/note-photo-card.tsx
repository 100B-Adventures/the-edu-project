import Link from 'next/link';

import { formatFeedDate } from '../../model/best-week';
import type { FeedItem } from '../../model/types';
import { FeedNoteMedia, noteKindLabel } from './feed-note-media';

/** 사진 카드(3:4). 사진이 비면 글 요약 틀. 작성 행동은 상세에서만 보인다. */
export const NotePhotoCard = ({ item }: { item: FeedItem }) => {
  const meta = [
    item.authorAlias?.trim() || '익명',
    formatFeedDate(item.publishedAt),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article
      className="border-line-line1 bg-system-background-alt rounded-card flex flex-col overflow-hidden border"
      data-testid="feed-photo-card"
    >
      <Link
        href={`/community/notes/${item.id}`}
        aria-label={`${item.title} 노트 보기`}
        className="focus-visible:ring-orange-10 flex h-full flex-col focus-visible:ring-2 focus-visible:outline-none"
      >
        <FeedNoteMedia
          item={item}
          ratioClass="aspect-[3/4]"
          badgeLabel={noteKindLabel(item)}
        />
        <span className="gap-inline-gap p-card-pad flex flex-col">
          <b className="font-body2-heading text-text-main line-clamp-2">
            {item.title}
          </b>
          <span className="font-caption-normal text-gray-9">{meta}</span>
        </span>
      </Link>
    </article>
  );
};
