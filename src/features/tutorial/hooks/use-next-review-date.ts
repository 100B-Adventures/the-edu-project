import { repository, wrongAnswerKeys } from '@/entities/wrong-answer';
import { useQuery } from '@tanstack/react-query';

/**
 * 6단계 'N회독 예고'(A225)가 보여 줄 방금 푼 문제의 다음 회독 날짜("11/27").
 * 튜토리얼 문제는 가장 늦게 등록된 줄이라, 다음 날짜가 잡힌 진행 중 줄 가운데 id 가 가장 큰 것을 고른다.
 */
export const useNextReviewDate = (enabled: boolean) => {
  const { data } = useQuery({
    queryKey: wrongAnswerKeys.list(),
    queryFn: () => repository.getWrongAnswers(),
    enabled,
    retry: false,
  });
  if (!enabled) return null;
  const now = Date.now();
  const latest = data?.items
    .filter(
      (item) =>
        item.status === 'ACTIVE' &&
        item.nextReviewAt &&
        new Date(item.nextReviewAt).getTime() > now
    )
    .sort((a, b) => b.id - a.id)[0];
  if (!latest?.nextReviewAt) return null;
  const date = new Date(latest.nextReviewAt);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};
