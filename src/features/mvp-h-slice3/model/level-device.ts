/**
 * 이 기기에 남는 레벨 테스트(비회원 토큰, 이어 풀기 저장본, 실전편 사진, 홈의 결과 줄)와 그 주인.
 * 주인 칸은 토큰마다 따로 적는다. null 은 비회원이 시작한 것, 칸이 없거나 토큰이 다르면 누구 것인지 모르는 옛 저장본이다.
 */
import { forgetGuestResult } from './guest-level-result';
import { clearLevelPhoto } from './level-photo-resume';

const TOKEN_KEY = 'odokgong.level.guest-token';
export const LEVEL_RESUME_KEY = 'odokgong.level.resume-v1';
const OWNER_KEY = 'odokgong.level.owner';

/** 주인 회원 번호. null = 비회원, undefined = 알 수 없음(옛 저장본). */
export type LevelOwner = number | null | undefined;

export const storedLevelGuestToken = () =>
  window.localStorage.getItem(TOKEN_KEY);

export const ensureLevelGuestToken = () => {
  const existing = storedLevelGuestToken();
  if (existing) return existing;
  const created = window.crypto.randomUUID();
  window.localStorage.setItem(TOKEN_KEY, created);
  return created;
};

/** 이 기기에 이어 쓸 수 있는 테스트가 남아 있는가. */
export const hasLevelDeviceData = () =>
  storedLevelGuestToken() !== null ||
  window.localStorage.getItem(LEVEL_RESUME_KEY) !== null;

export const readLevelOwner = (): LevelOwner => {
  try {
    const value = JSON.parse(
      window.localStorage.getItem(OWNER_KEY) ?? 'null'
    ) as { token?: string; memberId?: number | null } | null;
    if (!value || value.token !== storedLevelGuestToken()) return undefined;
    return typeof value.memberId === 'number' ? value.memberId : null;
  } catch {
    return undefined;
  }
};

export const saveLevelOwner = (memberId: number | null) =>
  window.localStorage.setItem(
    OWNER_KEY,
    JSON.stringify({ token: ensureLevelGuestToken(), memberId })
  );

/** 계정에 이어받은 토큰과 저장본만 버린다. 홈의 결과 줄은 남는다. */
export const dropLevelGuestToken = () => {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(OWNER_KEY);
};

/** 남의 것이거나 쓸 수 없는 저장본을 통째로 버린다. */
export const discardLevelDevice = () => {
  dropLevelGuestToken();
  window.localStorage.removeItem(LEVEL_RESUME_KEY);
  clearLevelPhoto();
  forgetGuestResult();
  clearFreshStart();
};

/** 주인 있는 것만 버린다(로그아웃). 아직 이어받지 않은 비회원 테스트는 남긴다. */
export const discardOwnedLevelDevice = () => {
  if (typeof readLevelOwner() === 'number') discardLevelDevice();
};

/**
 * 지금 보는 사람(회원 번호, 비회원은 null)이 쓰면 안 되는 저장본을 버린다.
 * 주인 있는 것은 그 회원만, 누구 것인지 모르는 것은 비회원에게 보이지 않는다.
 * 회원의 주인 모를 저장본은 여기서 두고, 서버에 확인한 뒤에 쓴다(adoptLevelDevice).
 */
export const enforceLevelOwner = (viewer: number | null) => {
  if (!hasLevelDeviceData()) return;
  const owner = readLevelOwner();
  if (typeof owner === 'number' && owner !== viewer) discardLevelDevice();
  else if (owner === undefined && viewer === null) discardLevelDevice();
};

const UNCLAIMED_KEY = 'odokgong.level.unclaimed';

/**
 * 아직 계정에 잇지 못한 토큰. 로그아웃이나 "다시 받기"로 저장본을 버려도 남아, 그 회원이 돌아오면 다시 잇는다.
 * 토큰만 두고 화면에는 쓰지 않는다.
 */
export const readUnclaimed = (): { token: string; memberId: number }[] => {
  try {
    const value = JSON.parse(
      window.localStorage.getItem(UNCLAIMED_KEY) ?? '[]'
    ) as unknown;
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

const saveUnclaimed = (list: { token: string; memberId: number }[]) =>
  window.localStorage.setItem(UNCLAIMED_KEY, JSON.stringify(list));

export const dropUnclaimed = (token: string) =>
  saveUnclaimed(readUnclaimed().filter((item) => item.token !== token));

export const queueUnclaimed = (memberId: number, token: string) => {
  dropUnclaimed(token);
  saveUnclaimed([...readUnclaimed(), { token, memberId }]);
};

/** 탈퇴한 회원은 돌아오지 않으니 못 이은 토큰도 지운다. */
export const dropUnclaimedOf = (memberId: number) =>
  saveUnclaimed(readUnclaimed().filter((item) => item.memberId !== memberId));

const FRESH_KEY = 'odokgong.level.fresh-start';

/** 만료 화면에서 "새 레벨 테스트 시작"을 눌렀다. 시작이 끝날 때까지 새로 고침해도 남는다. */
export const markFreshStart = () => window.localStorage.setItem(FRESH_KEY, '1');
export const hasFreshStart = () =>
  window.localStorage.getItem(FRESH_KEY) !== null;
export const clearFreshStart = () => window.localStorage.removeItem(FRESH_KEY);
