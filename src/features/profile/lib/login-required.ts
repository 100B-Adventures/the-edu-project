import axios from 'axios';

/** 학생 공개 프로필은 로그인 필수다(보안 QA S-01). 서버 컴포넌트에서 로그인 쿠키가 없을 때 던진다. */
export class LoginRequiredError extends Error {
  constructor() {
    super('LOGIN_REQUIRED');
  }
}

/** 쿠키가 없거나 백엔드가 401(토큰 없음·만료·종류 불일치)을 준 경우 */
export const isLoginRequired = (error: unknown) =>
  error instanceof LoginRequiredError ||
  (axios.isAxiosError(error) && error.response?.status === 401);
