import { useCallback, useEffect, useState } from 'react';

/** 떠 있는 창 겹침 순서(C6): 새로 뜬 창과 누른 창이 맨 앞. 뒤에 있는 창을 눌러도 앞으로 나온다. */
export const useWindowStack = (floatingKeys: string) => {
  const [zOrder, setZOrder] = useState<string[]>([]);
  useEffect(() => {
    const keys = floatingKeys ? floatingKeys.split(',') : [];
    setZOrder((prev) => {
      const kept = prev.filter((id) => keys.includes(id));
      return [...kept, ...keys.filter((id) => !kept.includes(id))];
    });
  }, [floatingKeys]);
  // 떠 있지 않은 창(붙은 창)은 순서에 넣지 않는다. 넣으면 떠 있는 창의 '맨 앞' 표시가 사라진다.
  const bringToFront = useCallback((panelId: string) => {
    setZOrder((prev) =>
      !prev.includes(panelId) || prev[prev.length - 1] === panelId
        ? prev
        : [...prev.filter((id) => id !== panelId), panelId]
    );
  }, []);
  return { zOrder, bringToFront };
};
