import { useEffect, useState } from 'react';

/** `until`(ms) 까지 남은 초. 0 이면 잠금이 풀린 것이다. */
export const useSecondsLeft = (until: number) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (until <= Date.now()) return;
    const timer = setInterval(() => {
      setTick((count) => count + 1);
      if (Date.now() >= until) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [until]);

  // 저장해 둔 시각으로 빼면 `until` 이 바뀐 첫 그림에서 남은 초가 크게 나온다.
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
};
