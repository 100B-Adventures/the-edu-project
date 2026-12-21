import {
  LoginRequiredError,
  isLoginRequired,
} from '@/features/profile/lib/login-required';
import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';

const axiosError = (status: number) => {
  const error = new AxiosError('x');
  error.response = { status } as AxiosError['response'];
  return error;
};

describe('학생 공개 프로필 로그인 필수 판정 (보안 QA S-01)', () => {
  it('쿠키 없음 오류와 백엔드 401 은 로그인 안내로 간다', () => {
    expect(isLoginRequired(new LoginRequiredError())).toBe(true);
    expect(isLoginRequired(axiosError(401))).toBe(true);
  });

  it('403·404·일반 오류는 로그인 안내가 아니다', () => {
    expect(isLoginRequired(axiosError(403))).toBe(false);
    expect(isLoginRequired(axiosError(404))).toBe(false);
    expect(isLoginRequired(new Error('boom'))).toBe(false);
  });
});
