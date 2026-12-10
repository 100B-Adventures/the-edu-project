import type { ReviewCard } from '@/entities/wrong-answer';

type QuestItemLike = {
  wrongAnswerId: number | null;
  challengeId: number | null;
  title?: string | null;
  unitTitle?: string | null;
  thumbUrl?: string | null;
  dueLabel?: string | null;
  reason?: string | null;
};

/**
 * FDD RV1(3.1.9 review.html:249·263): 퀘스트 카드를 누르면 바로 백지가 아니라 미리보기 시트가 먼저 열린다.
 * 시트가 쓰는 카드 모양으로 바꾼다. 틀린 문제 id 가 없으면 열 수 없어 null.
 */
export const questItemToCard = (item: QuestItemLike): ReviewCard | null => {
  if (item.wrongAnswerId === null) return null;
  return {
    wrongAnswerId: item.wrongAnswerId,
    challengeId: item.challengeId,
    title: item.title ?? item.unitTitle ?? null,
    unitName: item.unitTitle ?? null,
    thumbUrl: item.thumbUrl ?? null,
    reasons: item.reason ? [item.reason] : [],
    reasonText: null,
    dueBadge: { kind: 'QUEST', label: item.dueLabel ?? '' },
    reviewCount: 0,
    maxReviews: 0,
    lastReviewedAt: null,
    origin: null,
  };
};
