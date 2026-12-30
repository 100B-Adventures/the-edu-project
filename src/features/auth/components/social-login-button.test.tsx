import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import SocialLoginButton from './social-login-button';

let query = '';
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(query),
}));

describe('소셜 로그인 실패 안내', () => {
  it.each([
    ['kakao_failed', '카카오 로그인에 실패했습니다. 다시 시도해주세요.'],
    [
      '이 계정은 이메일로 로그인해 주세요.',
      '이 계정은 이메일로 로그인해 주세요.',
    ],
  ])('%s 는 정해진 안내를 보여준다', (error, message) => {
    query = new URLSearchParams({ error }).toString();
    render(<SocialLoginButton variant="text" />);

    expect(screen.getByText(message)).toBeTruthy();
  });

  it('모르는 값은 화면에 찍지 않는다', () => {
    query = new URLSearchParams({ error: '아무 문장' }).toString();
    render(<SocialLoginButton variant="text" />);

    expect(screen.queryByText('아무 문장')).toBeNull();
  });
});
