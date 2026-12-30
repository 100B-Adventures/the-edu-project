import { useEffect, useRef, useState } from 'react';

import type { LevelResult } from '../model/types';

export const RESULT_POLL_MS = 5_000;
/** 5초 간격 36번 = 3분. 그 뒤에는 자동 확인을 멈추고 학생이 누를 때만 다시 읽는다. */
export const RESULT_POLL_LIMIT = 36;

/** AI 분석 중인 결과를 끝날 때까지 간격을 두고 다시 읽는다. */
export const useLevelResultPoll = (
  result: LevelResult | null,
  read: (testId: number) => Promise<LevelResult>,
  onResult: (next: LevelResult) => void
) => {
  const testId = result?.aiState === 'PENDING' ? result.testId : null;
  const [round, setRound] = useState(0);
  const [stalledKey, setStalledKey] = useState('');
  const readRef = useRef(read);
  readRef.current = read;

  useEffect(() => {
    if (testId === null) return;
    let active = true;
    let attempts = 0;
    let timer: number;
    const tick = async () => {
      attempts += 1;
      // 한 번 못 읽어도 다음 차례에 다시 읽는다. 상한에 닿으면 멈추고 안내한다.
      const next = await readRef.current(testId).catch(() => null);
      if (!active) return;
      if (next && next.aiState !== 'PENDING') onResult(next);
      else if (attempts >= RESULT_POLL_LIMIT)
        setStalledKey(`${testId}:${round}`);
      else timer = window.setTimeout(() => void tick(), RESULT_POLL_MS);
    };
    timer = window.setTimeout(() => void tick(), RESULT_POLL_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [testId, round, onResult]);

  return {
    stalled: testId !== null && stalledKey === `${testId}:${round}`,
    recheck: () => setRound((current) => current + 1),
  };
};
