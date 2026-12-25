import type { ReviewCard } from '@/entities/wrong-answer';

/** 미리보기 시트가 쓰는 카드. 아직 N회독에 없는 새 문제(퀘스트·추천)는 wrongAnswerId 가 null 이고 '풀기 시작'(AC-62b)에서 등록된다. */
export type PreviewCard = Omit<ReviewCard, 'wrongAnswerId'> & {
  wrongAnswerId: number | null;
};

type QuestItemLike = {
  wrongAnswerId: number | null;
  challengeId: number | null;
  title?: string | null;
  unitTitle?: string | null;
  thumbUrl?: string | null;
  dueLabel?: string | null;
  reason?: string | null;
  /** 서버의 새 문제 판정. 줄이 있어도 1회독 전 '새로 풀 문제'면 true(AC-62b). */
  fresh?: boolean;
};

/**
 * FDD RV1(3.1.9 review.html:249·263): 퀘스트 카드를 누르면 바로 백지가 아니라 미리보기 시트가 먼저 열린다.
 * 시트가 쓰는 카드 모양으로 바꾼다. 틀린 문제 id 도 문제 id 도 없으면 열 수 없어 null.
 */
export const questItemToCard = (item: QuestItemLike): PreviewCard | null => {
  if (item.wrongAnswerId === null && item.challengeId === null) return null;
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
    fresh: item.fresh,
  };
};
