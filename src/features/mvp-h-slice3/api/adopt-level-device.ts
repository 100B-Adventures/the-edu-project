import { isAxiosError } from 'axios';

import {
  discardLevelDevice,
  dropUnclaimed,
  enforceLevelOwner,
  hasLevelDeviceData,
  queueUnclaimed,
  readLevelOwner,
  readUnclaimed,
  saveLevelOwner,
  storedLevelGuestToken,
} from '../model/level-device';
import { slice3Repository } from './slice3.repository';

const statusOf = (error: unknown) =>
  isAxiosError(error) ? error.response?.status : undefined;

/** 서버가 이 계정에는 잇지 않는다고 답했다(학생이 아님, 없는 테스트, 남의 것). 다시 하지 않는다. */
export const isFinalRefusal = (error: unknown) =>
  statusOf(error) === 403 || statusOf(error) === 409;

/** 못 이은 것을 다시 잇는 동안 화면이 기다리는 최대 시간. 늦은 답은 뒤에서 마저 처리한다. */
export const UNCLAIMED_WAIT_MS = 3000;

const retryOne = async (token: string) => {
  try {
    await slice3Repository.claimStoredLevel(token);
  } catch (error) {
    if (!isFinalRefusal(error)) return;
    if (statusOf(error) === 409 && token === storedLevelGuestToken()) {
      discardLevelDevice();
    }
  }
  dropUnclaimed(token);
};

/** 통신 문제로 못 이은 것을 다시 잇는다. /level 을 열 때와 홈에서 부른다. */
export const retryUnclaimed = async (memberId: number) => {
  const mine = readUnclaimed().filter((item) => item.memberId === memberId);
  if (mine.length === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.allSettled(mine.map((item) => retryOne(item.token))),
    new Promise((resolve) => {
      timer = setTimeout(resolve, UNCLAIMED_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
};

/** 로그인한 채 시작한 테스트를 잇는다. 실패해도 흐름을 막지 않고, 통신 문제면 남겨 두었다 다시 한다. */
export const claimStartedTest = async (memberId: number | undefined) => {
  const token = storedLevelGuestToken();
  if (memberId !== undefined && token) queueUnclaimed(memberId, token);
  try {
    await slice3Repository.claimLevel();
  } catch (error) {
    if (!isFinalRefusal(error)) return;
  }
  if (token) dropUnclaimed(token);
};

/**
 * 회원이 이 기기의 테스트를 쓰기 전에 부른다.
 * failed = 지금 확인하지 못해 쓰지도 버리지도 않는다. foreign = 학생이 아닌 계정이라 그대로 두고 보이지 않는다.
 * 비회원 것은 이어받고 주인을 적는다. 주인 모를 옛 저장본은 서버가 이어받기를 받아 줄 때만 쓴다.
 */
export const adoptLevelDevice = async (
  memberId: number,
  role?: string
): Promise<'ready' | 'failed' | 'foreign'> => {
  await retryUnclaimed(memberId);
  enforceLevelOwner(memberId);
  if (!hasLevelDeviceData()) return 'ready';
  const owner = readLevelOwner();
  if (owner === memberId) return 'ready';
  // 선생님·보호자 계정에는 잇지 않는다. 주인도 적지 않아 학생이 로그인하면 이어진다.
  if (role !== undefined && role !== 'ROLE_STUDENT') return 'foreign';
  const token = storedLevelGuestToken();
  // 토큰 없이 남은 저장본은 확인할 길이 없다.
  if (!token) {
    discardLevelDevice();
    return 'ready';
  }
  try {
    await slice3Repository.claimStoredLevel(token);
  } catch (error) {
    const status = statusOf(error);
    // 다른 계정의 것.
    if (status === 409) {
      discardLevelDevice();
      return 'ready';
    }
    // 학생의 403 은 서버에 없는 테스트다. 주인을 적지 않는다.
    if (status === 403 || (status === 404 && owner === undefined)) {
      if (status === 403 && role === undefined) return 'foreign';
      if (owner === undefined) discardLevelDevice();
      return 'ready';
    }
    if (owner === undefined) return 'failed';
    queueUnclaimed(memberId, token);
  }
  saveLevelOwner(memberId);
  return 'ready';
};
