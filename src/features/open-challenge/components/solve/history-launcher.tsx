'use client';

import {
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { useQuery } from '@tanstack/react-query';

import { useMyOpenChallengeDetailQuery } from '../../hooks/use-open-challenge';
import { HistoryListPanel } from './history-list-panel';
import { findSharedDrawing } from './shared-drawing-withdraw';

/**
 * FDD SN3·BK1(3.1.9 solve.html:567 예전 풀이 런처): 풀이·풀이노트·백지 화면의 오른쪽 도구 줄에 붙는 "예전 풀이" 창.
 * 숫자는 창 목록과 같은 풀이노트 조회의 건수다. 제출하지 않은 시도(AI 대화만 한 것)는 목록에 없으니 세지 않는다.
 * 보여 줄 것(풀이노트, 내릴 수 있는 공개 손풀이, 불러오기 실패 안내)이 없으면 런처를 만들지 않는다.
 */
export const useHistoryLauncher = (challengeId: number | null | undefined) => {
  const id = challengeId ? String(challengeId) : '';
  const { data: detail } = useMyOpenChallengeDetailQuery(id, {
    enabled: id !== '',
  });
  // 풀이노트는 시도에서만 생긴다. 시도·후기가 하나도 없으면 묻지 않는다(학생이 아닌 계정 포함).
  const hasRecord =
    !!detail && (detail.attempts.length > 0 || detail.reviews.length > 0);
  const { data: notes, isError } = useQuery({
    queryKey: solutionNoteKeys.byChallenge(Number(id)),
    queryFn: () => solutionNoteRepository.getHistory(Number(id)),
    enabled: id !== '' && hasRecord,
  });
  const count = notes?.totalCount ?? 0;
  if (count === 0 && !isError && !findSharedDrawing(detail?.reviews)) {
    return { panel: null };
  }
  return {
    panel: {
      id: 'history',
      label: '예전 풀이',
      title: count > 0 ? `예전 풀이 ${count}` : '예전 풀이',
      badge: count > 0 ? count : undefined,
      content: <HistoryListPanel challengeId={id} />,
    },
  };
};
