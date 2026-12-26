import { useRef, useState } from 'react';

/**
 * 목록의 항목마다 '요청 중'을 따로 센다.
 * mutate 의 호출별 콜백과 isPending/variables 는 마지막 호출만 따라가 앞 항목의 잠금이 풀린다.
 */
export function usePendingIds<T>() {
  const running = useRef(new Set<T>());
  const [pendingIds, setPendingIds] = useState<ReadonlySet<T>>(new Set<T>());

  const run = async (id: T, send: () => Promise<unknown>) => {
    if (running.current.has(id)) return;
    running.current.add(id);
    setPendingIds(new Set(running.current));
    try {
      await send();
    } catch {
      // 실패 처리는 mutation 쪽 몫이다. 여기서는 잠금만 풀어 다시 누를 수 있게 한다.
    } finally {
      running.current.delete(id);
      setPendingIds(new Set(running.current));
    }
  };

  return { pendingIds, run };
}
