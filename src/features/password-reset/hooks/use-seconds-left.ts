import { useEffect, useState } from 'react';

/** `until`(ms) 까지 남은 초. 0 이면 잠금이 풀린 것이다. */
export const useSecondsLeft = (until: number) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    if (until <= Date.now()) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [until]);

  return Math.max(0, Math.ceil((until - now) / 1000));
};
