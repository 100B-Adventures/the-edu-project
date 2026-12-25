'use client';

import { SolutionPanel } from '@/features/open-challenge/components/solve/solution-panel';

type BlankExplanationProps = {
  /** 서버 비용 조회 값. 받기 전에는 없고, 그때는 30 으로 안내한다. */
  cost?: { free: boolean; cost: number };
  attemptId: string | null;
  challengeId: number;
  ensureAttempt: () => Promise<string>;
};

/** 백지 화면 오른쪽 줄 '해설' 창의 내용. */
export const BlankExplanation = ({
  cost,
  attemptId,
  challengeId,
  ensureAttempt,
}: BlankExplanationProps) => (
  <section
    aria-label="해설"
    className="gap-content-gap flex flex-col"
  >
    <h2 className="font-body1-heading text-gray-12">해설</h2>
    <p className="font-body2-normal text-gray-9">
      {cost?.free
        ? '이 해설은 무료예요.'
        : `해설을 펼치면 ${cost?.cost || 30} EXP가 차감돼요. 창을 여는 것만으로는 차감되지 않아요.`}
    </p>
    <SolutionPanel
      attemptId={attemptId}
      challengeId={challengeId}
      isLoggedIn
      ensureAttempt={ensureAttempt}
    />
  </section>
);
