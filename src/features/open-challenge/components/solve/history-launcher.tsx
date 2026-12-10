'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui';

import {
  useMyOpenChallengeDetailQuery,
  useOpenChallengeDetailQuery,
} from '../../hooks/use-open-challenge';
import { ChallengeHistoryDialog } from './challenge-history-dialog';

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
      badge: count,
      content: (
        <section
          aria-label="예전 풀이"
          className="gap-content-gap flex flex-col"
        >
          <p className="font-body2-normal text-gray-9">
            전에 도전했던 문제예요. 이전 답안과 공유한 풀이를 다시 볼 수 있어요.
          </p>
          <Button
            type="button"
            variant="outlined"
            onClick={() => setOpen(true)}
          >
            도전 내역 보기
          </Button>
        </section>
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
