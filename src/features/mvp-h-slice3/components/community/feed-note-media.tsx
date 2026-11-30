import { PublicRedactedNoteImage } from '@/features/public-note-redaction/components/public-redacted-note-image';
import { StatusBadge } from '@/shared/components/ui/status-badge';

import type { FeedItem } from '../../model/types';

export const noteKindLabel = (item: FeedItem) => {
  if (item.noteKind === 'CONCEPT') return '개념노트';
  if (item.noteKind === 'SOLUTION') return '풀이노트';
  return '공개 노트';
};

/**
 * 노트 사진 칸. 사진이 있으면 가림 사본, 비면 글 요약 틀(회색 자리)을 그린다. 깨진 img 는 만들지 않는다.
 * 종류 배지(개념/풀이)는 사진 왼쪽 위에 얹는다.
 */
export const FeedNoteMedia = ({
  item,
  ratioClass,
  badgeLabel,
}: {
  item: FeedItem;
  ratioClass: string;
  badgeLabel: string;
}) => (
  <div
    className={`bg-gray-1 relative w-full overflow-hidden ${ratioClass}`}
    data-testid="feed-note-media"
  >
    {item.redactedImageUrl ? (
      <PublicRedactedNoteImage
        redactedImageUrl={item.redactedImageUrl}
        alt={`${item.title} 가림 사본`}
        className="size-full rounded-none object-cover object-top"
      />
    ) : (
      <p className="font-body2-normal text-gray-9 p-card-pad line-clamp-6">
        {item.preview}
      </p>
    )}
    <StatusBadge
      variant="default"
      label={badgeLabel}
      className="absolute top-2 left-2 bg-white"
    />
  </div>
);
