'use client';

import Image from 'next/image';

import type { ReviewCard as ReviewCardData } from '@/entities/wrong-answer';
import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';

import { MAX_REVIEWS_FALLBACK, STUCK_REASON_LABEL } from '../review-labels';

type ReviewCardProps = {
  card: ReviewCardData;
  onOpen: (card: ReviewCardData) => void;
};

const DUE_BADGE_STYLE: Record<string, string> = {
  DUE_NOW: 'bg-orange-9 text-white',
  TOMORROW: 'border-orange-9 text-orange-10 border bg-white',
  DAY_AFTER: 'border-orange-9 text-orange-10 border bg-white',
  LATER: 'border-line-line2 text-text-sub1 border bg-white',
};

const reasonText = (card: ReviewCardData) =>
  card.reasonText ||
  card.reasons.map((code) => STUCK_REASON_LABEL[code] ?? code).join(' · ');

/** 시안 review.html:254 `.ft em`: 오늘 풀 차례면 그렇게, 아니면 "다시 풀 날 내일" 처럼 기한 글자에서 "풀 때"를 뺀다. */
const nextText = (card: ReviewCardData) =>
  card.dueBadge.kind === 'DUE_NOW'
    ? '오늘 다시 풀 차례'
    : `다시 풀 날 ${card.dueBadge.label.replace(/\s*풀 때$/, '')}`.trim();

/** 시안 review.html `.pc` 카드: 썸네일(없으면 빈 자리) · 기한 배지 · 이유 칩 · 단원 · 제목 · 회독 점과 다음 차례 */
export const ReviewCard = ({ card, onOpen }: ReviewCardProps) => {
  const total = card.maxReviews || MAX_REVIEWS_FALLBACK;
  const reasons = reasonText(card);
  return (
    <Button
      variant="unstyled"
      onClick={() => onOpen(card)}
      data-testid="review-card"
      className="border-line-line1 rounded-card hover:border-orange-9 hover:shadow-popover flex min-w-0 flex-col overflow-hidden border bg-white text-left transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5"
    >
      <span className="bg-gray-1 shell:h-48 relative block h-40 w-full overflow-hidden">
        {card.thumbUrl ? (
          <Image
            src={card.thumbUrl}
            alt=""
            fill
            unoptimized
            className="object-contain"
          />
        ) : null}
        <span
          className={cn(
            'rounded-pill font-caption-heading min-h-badge-min absolute top-3 left-3 inline-flex items-center px-2.5',
            DUE_BADGE_STYLE[card.dueBadge.kind] ?? DUE_BADGE_STYLE.LATER
          )}
        >
          {card.dueBadge.kind === 'DUE_NOW' && (
            <i
              aria-hidden="true"
              className="mr-1.5 size-1.5 animate-pulse rounded-full bg-current"
            />
          )}
          {card.dueBadge.label}
        </span>
      </span>
      <span className="p-card-pad flex min-w-0 flex-col gap-1">
        {reasons && (
          <span className="font-caption-heading text-orange-10 bg-orange-1 rounded-button w-fit px-2 py-0.5">
            {reasons}
          </span>
        )}
        {card.unitName && (
          <span className="font-body2-heading text-text-sub1 truncate">
            {card.unitName}
          </span>
        )}
        {card.origin?.label && (
          <span
            data-testid="review-card-origin"
            className="font-label-heading text-text-sub1"
          >
            {card.origin.label}
          </span>
        )}
        <span className="font-headline2-heading text-text-main truncate">
          {card.title ?? '문제'}
        </span>
        <span className="mt-1 flex items-center gap-1.5">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={cn(
                'size-3.5 rounded-full',
                index < card.reviewCount ? 'bg-orange-9' : 'bg-gray-3'
              )}
            />
          ))}
          <span
            data-testid="review-card-count"
            className="font-label-heading text-text-main ml-2"
          >
            {card.reviewCount}/{total}회독
          </span>
          <em
            data-testid="review-card-next"
            className="font-label-heading text-text-sub1 ml-auto not-italic"
          >
            {nextText(card)}
          </em>
        </span>
      </span>
    </Button>
  );
};
