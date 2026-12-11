import { useQuery } from '@tanstack/react-query';

import { tutorialRepository } from '../api/tutorial.repository';

export const TUTORIAL_KEY = ['student', 'tutorial'] as const;

/** 튜토리얼 진행(NB-17). 안내 서랍과 내 학습의 '이어서 하기' 카드가 같은 조회를 나눠 쓴다. */
export const useTutorialView = () =>
  useQuery({
    queryKey: TUTORIAL_KEY,
    queryFn: tutorialRepository.get,
    staleTime: 15_000,
    retry: false,
  });
