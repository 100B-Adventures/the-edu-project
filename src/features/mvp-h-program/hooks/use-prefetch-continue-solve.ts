import { useEffect } from 'react';

import { openChallengeKeys, repository } from '@/entities/open-challenge';
import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { useQueryClient } from '@tanstack/react-query';

const CHALLENGE_HREF = /^\/open-challenge\/(\d+)(?:\?|$)/;

/**
 * '이어서 풀기'가 가는 풀이 화면이 첫 장면에서 로딩 뼈대만 그리지 않도록, 일차 화면이 열릴 때 그 화면이 처음 읽는 두 조회를 미리 받아 둔다.
 * 풀이 화면은 문제 상세를 받은 뒤에야 '이미 낸 풀이노트' 조회를 시작해(응답 순서에 따라 결과가 갈리지 않게 하려는 규칙) 두 번 기다리는데,
 * 둘을 같은 키로 한꺼번에 받아 두면 이동하는 순간 캐시가 이미 차 있거나(없으면 진행 중인 요청을 이어 받아) 한 번만 기다린다.
 * 휴대폰은 머리·사이드바가 없어 뼈대에 보이는 글자가 한 자도 없으므로(걷기 390 단계 7 '빈 화면') 이 대기가 곧 빈 화면이었다.
 */
export const usePrefetchContinueSolve = (href: string | null | undefined) => {
  const queryClient = useQueryClient();
  useEffect(() => {
    const id = href ? CHALLENGE_HREF.exec(href)?.[1] : undefined;
    if (!id) return;
    void queryClient.prefetchQuery({
      queryKey: openChallengeKeys.detail(id),
      queryFn: () => repository.getDetail(id),
    });
    void queryClient.prefetchQuery({
      queryKey: solutionNoteKeys.byChallenge(Number(id)),
      queryFn: () => solutionNoteRepository.getHistory(Number(id)),
    });
  }, [href, queryClient]);
};
