'use client';

import { useQuery } from '@tanstack/react-query';

import { type LevelTestRow, backendExtras } from '../api/backend-extras';
import {
  forgetLevelGuestToken,
  slice3Repository,
  storedLevelGuestToken,
} from '../api/slice3.repository';
import {
  readGuestClaim,
  readGuestLevelTestId,
  saveGuestClaim,
} from '../model/guest-level-result';
import { clearResumeSnapshot } from './use-level-test-flow';

/** 이 회원이 이 테스트를 아직 잇지 않았으면 한 번 잇는다. 실패하면 다음에 다시 한다. */
const claimOnce = async (memberId: number, testId: number) => {
  const done = readGuestClaim(memberId, testId);
  if (done) return done;
  const token = storedLevelGuestToken();
  if (!token) return null;
  try {
    await slice3Repository.claimStoredLevel(token);
  } catch {
    return null;
  }
  const claim = { memberId, testId, tokenDropped: false };
  saveGuestClaim(claim);
  return claim;
};

/**
 * 비회원으로 본 테스트를 로그인한 학생 계정에 잇고, 그 결과 한 건을 돌려준다(A13 → A14).
 * 내 목록에 없으면(다른 계정이 가져간 기록 등) 아무것도 돌려주지 않는다.
 */
export const useClaimGuestLevelTest = (memberId: number) =>
  useQuery({
    queryKey: ['level', 'guestResult', memberId],
    retry: false,
    // 결과를 열고 돌아온 홈에 지난 줄이 잠깐이라도 남지 않게 한다.
    gcTime: 0,
    queryFn: async (): Promise<LevelTestRow | null> => {
      const testId = readGuestLevelTestId();
      if (testId === null) return null;
      const claim = await claimOnce(memberId, testId);
      const rows = await backendExtras.myLevelTests();
      const row = rows.find((item) => item.id === testId) ?? null;
      // 제출까지 끝난 것이 확인된 뒤에 버린다. 풀던 중이면 그 토큰으로 이어 풀어야 한다.
      if (row && claim && !claim.tokenDropped) {
        forgetLevelGuestToken();
        clearResumeSnapshot(testId);
        saveGuestClaim({ ...claim, tokenDropped: true });
      }
      return row;
    },
  });
