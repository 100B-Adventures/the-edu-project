'use client';

import { useState } from 'react';

import {
  useMyOpenChallengeDetailQuery,
  useOpenChallengeDetailQuery,
} from '../../hooks/use-open-challenge';
import { ChallengeHistoryDialog } from './challenge-history-dialog';
import { HistoryListPanel } from './history-list-panel';

/** 예전 풀이가 몇 건인지(시도 + 공유한 풀이). 내용이 없으면 0. */
export const historyTotal = (
  history: { attempts: unknown[]; reviews: unknown[] } | null | undefined
): number => (history ? history.attempts.length + history.reviews.length : 0);

/**
 * FDD SN3·BK1(3.1.9 solve.html:567 예전 풀이 런처): 풀이노트·백지 화면의 오른쪽 도구 줄에 붙는 "예전 풀이" 창.
 * 문제가 없거나 예전 풀이가 0건이면 null 을 돌려 런처를 만들지 않는다.
 */
export const useHistoryLauncher = (challengeId: number | null | undefined) => {
  const id = challengeId ? String(challengeId) : '';
  const [open, setOpen] = useState(false);
  const { data: challenge } = useOpenChallengeDetailQuery(id, {
    enabled: id !== '',
  });
  const { data: history } = useMyOpenChallengeDetailQuery(id, {
    enabled: id !== '',
  });
  const count = historyTotal(history);
  if (!challenge || count === 0) return { panel: null, dialog: null };
  return {
    panel: {
      id: 'history',
      label: '예전 풀이',
      title: `예전 풀이 ${count}`,
      badge: count,
      content: (
        <HistoryListPanel
          challengeId={id}
          onOpenFull={() => setOpen(true)}
        />
      ),
    },
    dialog: (
      <ChallengeHistoryDialog
        challengeId={id}
        challenge={challenge}
        isOpen={open}
        onOpenChange={setOpen}
      />
    ),
  };
};
