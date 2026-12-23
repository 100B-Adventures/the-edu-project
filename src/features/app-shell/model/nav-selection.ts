import { useEffect } from 'react';

import { create } from 'zustand';

/** 막힌 화면(시안 E-ROOM-1)에서는 왼쪽 메뉴·아래 탭에 고른 항목이 없다. 화면이 켜 두는 동안만 끈다. */
export const useNavSelection = create<{ suppressed: boolean }>(() => ({
  suppressed: false,
}));

export const useSuppressNavSelection = (on: boolean) => {
  useEffect(() => {
    if (!on) return;
    useNavSelection.setState({ suppressed: true });
    return () => useNavSelection.setState({ suppressed: false });
  }, [on]);
};
