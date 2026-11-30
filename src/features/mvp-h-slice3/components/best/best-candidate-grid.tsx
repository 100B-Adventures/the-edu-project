import type { BestCandidate } from '../../model/types';
import { BestCandidateCard } from './best-candidate-card';

/** 후보 격자: ≤767 2열, 768 이상 3열(시안 .grid g2·g3). */
export const BestCandidateGrid = ({
  candidates,
  activeId,
  onOpen,
  onStar,
  className,
}: {
  candidates: BestCandidate[];
  activeId: number | null;
  onOpen: (id: number) => void;
  onStar: (candidate: BestCandidate) => void;
  className?: string;
}) => (
  <div
    data-testid="best-candidate-grid"
    className={`gap-block-gap tablet:grid-cols-3 grid grid-cols-2 ${className ?? ''}`}
  >
    {candidates.map((candidate) => (
      <BestCandidateCard
        key={candidate.publicNoteId}
        candidate={candidate}
        active={candidate.publicNoteId === activeId}
        onOpen={() => onOpen(candidate.publicNoteId)}
        onStar={() => onStar(candidate)}
      />
    ))}
  </div>
);
