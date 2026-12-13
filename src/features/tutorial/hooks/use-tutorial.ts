import { useHydrated } from '@/shared/hooks/use-hydrated';
import { useQuery } from '@tanstack/react-query';

import { tutorialRepository } from '../api/tutorial.repository';

export const TUTORIAL_KEY = ['student', 'tutorial'] as const;

/** 튜토리얼 진행(NB-17). 안내 서랍과 내 학습의 '이어서 하기' 카드가 같은 조회를 나눠 쓴다. */
export const useTutorialView = () => {
  const query = useQuery({
    queryKey: TUTORIAL_KEY,
    queryFn: tutorialRepository.get,
    staleTime: 15_000,
    retry: false,
  });
  // 서버 HTML 은 안내 서랍 없이 그려진다. 하이드레이션 첫 렌더는 서버와 같게 비워 둔다(React #418).
  const hydrated = useHydrated();
  // 이 훅은 조회 상태 전체를 그대로 돌려줘야 해서 펼친다(필드 몇 개만 읽는 호출은 없다).
  // eslint-disable-next-line @tanstack/query/no-rest-destructuring
  return hydrated ? query : { ...query, data: undefined };
};
