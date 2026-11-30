'use client';

import { PublicRedactedNoteImage } from '@/features/public-note-redaction/components/public-redacted-note-image';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { Star } from 'lucide-react';

import type { BestCandidate } from '../../model/types';

/** 건수 줄. 값이 없는 칸(구 응답)은 그리지 않는다. */
export const BestCounts = ({ candidate }: { candidate: BestCandidate }) => {
  const cells: [string, number | null | undefined][] = [
    ['첨삭', candidate.commentCount],
    ['고침', candidate.fixCount],
    ['핀 확인', candidate.pinCount],
  ];
  const shown = cells.filter(([, value]) => typeof value === 'number');
  if (!shown.length) return null;
  return (
    <span
      className="font-caption-normal text-gray-9 gap-content-gap flex flex-wrap"
      data-testid="best-counts"
    >
      {shown.map(([label, value]) => (
        <span key={label}>
          {label} {value}
        </span>
      ))}
    </span>
  );
};

export const BestCandidateCard = ({
  candidate,
  active,
  onOpen,
  onStar,
}: {
  candidate: BestCandidate;
  active: boolean;
  onOpen: () => void;
  onStar: () => void;
}) => (
  <div
    className={cn(
      'rounded-card p-content-gap gap-content-gap relative grid min-w-0 border-2',
      active ? 'border-text-main bg-white' : 'border-transparent'
    )}
    data-testid="best-candidate-card"
  >
    <Button
      variant="unstyled"
      onClick={onOpen}
      aria-label={`${candidate.studentName} ${candidate.title} 크게 보기`}
      aria-pressed={active}
      className="gap-content-gap grid min-w-0 text-left"
    >
      <span className="bg-gray-1 rounded-card block aspect-[3/4] overflow-hidden">
        {candidate.redactedImageUrl ? (
          <PublicRedactedNoteImage
            redactedImageUrl={candidate.redactedImageUrl}
            alt={`${candidate.title} 노트`}
            className="size-full object-cover"
          />
        ) : (
          <span className="font-caption-normal text-gray-9 p-content-gap text-three-lines block">
            {candidate.preview}
          </span>
        )}
      </span>
      <b className="font-body2-heading text-text-main truncate">
        {candidate.studentName} · {candidate.title}
      </b>
      <BestCounts candidate={candidate} />
    </Button>
    <Button
      variant="unstyled"
      onClick={onStar}
      aria-label={
        candidate.selected
          ? `${candidate.title} 베스트에서 빼기`
          : `${candidate.title} 베스트로 정하기`
      }
      aria-pressed={candidate.selected}
      className={cn(
        'size-touch-min rounded-pill absolute top-2 right-2 grid place-items-center shadow-sm',
        candidate.selected
          ? 'bg-orange-9 text-white'
          : 'text-text-main bg-white'
      )}
    >
      <Star
        aria-hidden
        className="size-5"
      />
    </Button>
  </div>
);
