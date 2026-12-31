import { useEffect, useState } from 'react';

/** 1023 이하인가. 말풍선 대신 아래 시트(N11), 머리줄 핀 칩(N13)은 이때만 그린다. */
export const useNarrow = () => {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setNarrow(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return narrow;
};
