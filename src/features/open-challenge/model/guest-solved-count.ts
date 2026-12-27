/** 비회원이 가입 없이 푼 문제 수(이 기기). FDD F-14 의 한 문제 제한에 쓴다. */
const GUEST_SOLVED_COUNT_KEY = 'oc-guest-solved-count';

const readGuestSolvedCount = (): number => {
  if (typeof window === 'undefined') return 0;
  const raw = window.localStorage.getItem(GUEST_SOLVED_COUNT_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

export const bumpGuestSolvedCount = (): number => {
  const next = readGuestSolvedCount() + 1;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(GUEST_SOLVED_COUNT_KEY, String(next));
  }
  return next;
};
