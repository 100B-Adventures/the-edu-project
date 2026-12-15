'use client';

import { useEffect, useState } from 'react';

import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';

/**
 * 선생님 홈 메뉴 옆 숫자(시안 t-requests `.cnt`): 아직 처리하지 않은 1:1 신청 건수.
 * 선생님이 아니거나 못 불러오면 0 이라 숫자를 그리지 않는다.
 */
export const usePendingRequestCount = (enabled: boolean) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void backendExtras
      .teacherLessonRequests()
      .then((rows) => {
        if (active) setCount(rows.length);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled]);
  return enabled ? count : 0;
};
