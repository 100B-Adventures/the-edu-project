/**
 * 가입 전에 이 기기에서 본 레벨 테스트를 가입 뒤 홈이 잇는 데 쓰는 표시(C17).
 * 이어 풀기 저장본(만료되면 지워진다)과 따로 두어, 만료가 회원의 결과 줄을 지우지 않게 한다.
 */
const TEST_KEY = 'odokgong.level.guest-test-id';
const CLAIM_KEY = 'odokgong.level.guest-claim';

export type GuestClaim = {
  memberId: number;
  testId: number;
  /** 이어받은 뒤 비회원 토큰을 새로 받게 했는지. */
  tokenDropped: boolean;
};

export const rememberGuestLevelTest = (testId: number) =>
  window.localStorage.setItem(TEST_KEY, String(testId));

export const readGuestLevelTestId = (): number | null => {
  const testId = Number(window.localStorage.getItem(TEST_KEY));
  return testId > 0 ? testId : null;
};

export const forgetGuestResult = () => {
  window.localStorage.removeItem(TEST_KEY);
  window.localStorage.removeItem(CLAIM_KEY);
};

/** 학생이 결과를 한 번 열면 홈의 결과 줄을 더 띄우지 않는다. */
export const forgetGuestLevelTest = (testId: number) => {
  if (readGuestLevelTestId() === testId) forgetGuestResult();
};

export const readGuestClaim = (
  memberId: number,
  testId: number
): GuestClaim | null => {
  try {
    const value = JSON.parse(
      window.localStorage.getItem(CLAIM_KEY) ?? 'null'
    ) as GuestClaim | null;
    return value?.memberId === memberId && value.testId === testId
      ? value
      : null;
  } catch {
    return null;
  }
};

export const saveGuestClaim = (claim: GuestClaim) =>
  window.localStorage.setItem(CLAIM_KEY, JSON.stringify(claim));
