'use client';

import { useQuery } from '@tanstack/react-query';

import { type LevelTestRow, backendExtras } from '../api/backend-extras';
import {
  slice3Repository,
  storedLevelGuestToken,
} from '../api/slice3.repository';
import { readGuestLevelTestId } from './use-level-test-flow';

/**
 * 비회원으로 본 테스트를 로그인한 학생 계정에 잇고, 그 결과 한 건을 돌려준다(A13 → A14).
 * 내 목록에 없으면(다른 계정이 가져간 기록 등) 아무것도 돌려주지 않는다.
 */
export const useClaimGuestLevelTest = (memberId: number | null) =>
  useQuery({
    queryKey: ['level', 'guestResult', memberId],
    enabled: memberId !== null,
    retry: false,
    queryFn: async (): Promise<LevelTestRow | null> => {
      const testId = readGuestLevelTestId();
      const token = storedLevelGuestToken();
      if (testId === null || !token) return null;
      await slice3Repository.claimStoredLevel(token).catch(() => undefined);
      const rows = await backendExtras.myLevelTests();
      return rows.find((row) => row.id === testId) ?? null;
    },
  });
