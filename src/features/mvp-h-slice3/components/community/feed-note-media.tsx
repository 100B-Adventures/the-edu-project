'use client';

import { PublicRedactedNoteImage } from '@/features/public-note-redaction/components/public-redacted-note-image';
import { StatusBadge } from '@/shared/components/ui/status-badge';
import { FileText, History } from 'lucide-react';

import type { FeedItem } from '../../model/types';
import { useNotePhoto } from './note-photo-guard';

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
  showFix = false,
}: {
  item: FeedItem;
  ratioClass: string;
  badgeLabel: string;
  /** 시안 .fixb: 우수 카드 사진 오른쪽 아래 "N번 고침". 값이 없거나 0이면 그리지 않는다. */
  showFix?: boolean;
}) => {
  // 너무 작은 자리표시 그림(1x1·48px 로고)은 사진으로 치지 않고 글 요약 틀로 돌린다.
  const { photo, onLoad } = useNotePhoto(item.redactedImageUrl);
  return (
    <div
      className={`bg-gray-2 relative w-full overflow-hidden ${ratioClass}`}
      data-testid="feed-note-media"
    >
      {photo ? (
        <PublicRedactedNoteImage
          redactedImageUrl={photo}
          onLoad={onLoad}
          loading="lazy"
          alt={`${item.title} 가림 사본`}
          className="size-full rounded-none object-cover object-top"
        />
      ) : (
        <div
          className="font-body2-normal text-gray-9 p-card-pad flex size-full flex-col items-center justify-center gap-2 pt-12 text-center"
          data-testid="feed-note-no-photo"
        >
          <FileText
            aria-hidden
            className="size-6"
          />
          <span className="font-caption-heading">사진 없는 노트</span>
          <p className="line-clamp-3">{item.preview}</p>
        </div>
      )}
      <StatusBadge
        variant="default"
        label={badgeLabel}
        className="absolute top-2 left-2 bg-white"
      />
      {showFix && item.fixCount ? (
        <span
          className="font-caption-heading bg-gray-12 rounded-pill absolute right-2 bottom-2 inline-flex items-center gap-1 px-2 py-1 text-white"
          data-testid="feed-fix-chip"
        >
          <History
            aria-hidden
            className="size-3.5"
          />
          {item.fixCount}번 고침
        </span>
      ) : null}
    </div>
  );
};
