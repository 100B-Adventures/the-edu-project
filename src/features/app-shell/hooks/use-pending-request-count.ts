'use client';

import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { useQuery } from '@tanstack/react-query';

/** 선생님 메뉴 옆 신청 건수 쿼리 키. 승인·거절이 끝나면 이 키를 무효화해 숫자를 다시 읽는다. */
export const PENDING_REQUEST_COUNT_KEY = [
  'teacher',
  'lesson-requests',
  'pending-count',
] as const;

/**
 * 선생님 홈 메뉴 옆 숫자(시안 t-requests `.cnt`): 아직 처리하지 않은 1:1 신청 건수.
 * 선생님이 아니거나 못 불러오면 0 이라 숫자를 그리지 않는다.
 */
export const usePendingRequestCount = (enabled: boolean) => {
  const { data } = useQuery({
    queryKey: PENDING_REQUEST_COUNT_KEY,
    queryFn: async () => (await backendExtras.teacherLessonRequests()).length,
    enabled,
    retry: false,
  });
  return enabled ? (data ?? 0) : 0;
};
