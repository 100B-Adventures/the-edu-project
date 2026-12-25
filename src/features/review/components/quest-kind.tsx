import { cn } from '@/shared/lib';
import { Sprout } from 'lucide-react';

/** 아직 N회독 줄이 없는 문제 = 새 문제, 줄이 있으면 다시 풀 문제(정의서 day.review v3.1.14). */
export const isNewProblem = (item: { wrongAnswerId: number | null }) =>
  item.wrongAnswerId === null;

/** 퀘스트 머리말: '새 문제 1 · 다시 풀 문제 2'. 0 인 쪽은 적지 않는다. */
export const questCountText = (items: { wrongAnswerId: number | null }[]) => {
  const fresh = items.filter(isNewProblem).length;
  return [
    fresh > 0 ? `새 문제 ${fresh}` : null,
    items.length > fresh ? `다시 풀 문제 ${items.length - fresh}` : null,
  ]
    .filter(Boolean)
    .map((text) => `${text} · `)
    .join('');
};

/** 퀘스트 칸의 표: 새 문제 = 주황 테 '처음 풀기'(새싹), 다시 풀 문제 = 회색 테 '다시 풀기'. */
export const QuestKindTag = ({ fresh }: { fresh: boolean }) => (
  <span
    data-testid="quest-kind"
    className={cn(
      'font-caption-heading rounded-pill inline-flex items-center gap-1 border px-2 whitespace-nowrap',
      fresh
        ? 'border-orange-9 text-orange-10'
        : 'border-line-line2 text-text-sub1'
    )}
  >
    {fresh && (
      <Sprout
        size={12}
        aria-hidden="true"
      />
    )}
    {fresh ? '처음 풀기' : '다시 풀기'}
  </span>
);
