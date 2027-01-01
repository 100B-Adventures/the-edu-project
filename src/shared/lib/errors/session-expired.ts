import { AuthError } from '@/shared/lib/error';

export const SESSION_EXPIRED = 'SESSION_EXPIRED';
export const SESSION_EXPIRED_MESSAGE =
  '로그인이 만료되었습니다. 다시 로그인해 주세요.';

export const isSessionExpiredError = (error: unknown): boolean =>
  error instanceof AuthError && error.message === SESSION_EXPIRED;
