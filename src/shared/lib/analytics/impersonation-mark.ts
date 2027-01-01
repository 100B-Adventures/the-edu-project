/*
 * 관리자가 회원 화면을 대신 보는 동안(최대 30분)의 표시. 그 상태를 아는 쿠키는 HttpOnly 라
 * 화면 코드가 못 읽어, 배너가 이 값을 남기고 지운다. 표시가 있으면 퍼널 이벤트를 보내지 않는다.
 */
const KEY = 'odok.impersonating-until';

export const markImpersonation = (until: number) => {
  try {
    if (until > Date.now()) window.localStorage.setItem(KEY, String(until));
    else window.localStorage.removeItem(KEY);
  } catch {}
};

export const isImpersonationMarked = (now: number = Date.now()) => {
  try {
    return Number(window.localStorage.getItem(KEY) ?? 0) > now;
  } catch {
    return false;
  }
};
