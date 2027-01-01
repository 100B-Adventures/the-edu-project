import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

describe('초대를 다녀오는 카카오 로그인', () => {
  const link = () => screen.getByRole('link', { name: '카카오로 시작하기' });
  const state = () =>
    new URL(link().getAttribute('href')!).searchParams.get('state');

  beforeEach(() => window.sessionStorage.clear());

  it('선생님 초대 토큰은 카카오 주소에 싣지 않고 누를 때 이 탭에 적는다', () => {
    query = '';
    render(
      <SocialLoginButton
        variant="text"
        invite={{ kind: 'teacher', token: 'secret-t' }}
      />
    );

    expect(link().getAttribute('href')).not.toContain('secret-t');
    expect(state()).toBe('from:%2Finvite-return');
    expect(readPendingInvite()).toBeNull();

    fireEvent.click(link());
    expect(readPendingInvite()).toEqual({
      kind: 'teacher',
      token: 'secret-t',
    });
  });

  it('카카오 오류로 돌아오면 적어 둔 선생님 초대로 돌아갈 곳을 다시 싣는다', () => {
    savePendingInvite({ kind: 'teacher', token: 'secret-t' });
    query = 'error=kakao_failed';
    render(<SocialLoginButton variant="text" />);

    expect(state()).toBe('from:%2Finvite-return');
    expect(link().getAttribute('href')).not.toContain('secret-t');
  });

  it('카카오 오류로 돌아오면 수업 링크 토큰을 다시 싣는다', () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1' });
    query = 'error=kakao_failed';
    render(<SocialLoginButton variant="text" />);

    expect(state()).toBe('inviteToken:room-1');
  });

  it('오류 없이 연 로그인 화면은 적어 둔 초대를 쓰지 않는다', () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1' });
    query = '';
    render(<SocialLoginButton variant="text" />);

    expect(state()).toBeNull();
  });
});
