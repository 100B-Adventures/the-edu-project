import { isAxiosError } from 'axios';

import {
  discardLevelDevice,
  enforceLevelOwner,
  hasLevelDeviceData,
  readLevelOwner,
  saveLevelOwner,
  storedLevelGuestToken,
} from '../model/level-device';
import { slice3Repository } from './slice3.repository';

const statusOf = (error: unknown) =>
  isAxiosError(error) ? error.response?.status : undefined;

/**
 * 회원이 이 기기의 테스트를 쓰기 전에 부른다. false 는 지금 확인하지 못해 쓰지도 버리지도 않는다는 뜻이다.
 * 비회원 것은 이어받고 주인을 적는다. 주인 모를 옛 저장본은 서버가 이어받기를 받아 줄 때만 쓴다.
 */
export const adoptLevelDevice = async (memberId: number): Promise<boolean> => {
  enforceLevelOwner(memberId);
  if (!hasLevelDeviceData()) return true;
  const owner = readLevelOwner();
  if (owner === memberId) return true;
  const token = storedLevelGuestToken();
  // 토큰 없이 남은 저장본은 확인할 길이 없다.
  if (!token) {
    discardLevelDevice();
    return true;
  }
  try {
    await slice3Repository.claimStoredLevel(token);
  } catch (error) {
    const status = statusOf(error);
    // 다른 계정의 것.
    if (status === 409) {
      discardLevelDevice();
      return true;
    }
    if (owner === undefined) {
      if (status !== 403 && status !== 404) return false;
      discardLevelDevice();
      return true;
    }
  }
  saveLevelOwner(memberId);
  return true;
};
