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
    ['kakao_failed', '카카오 로그인을 끝내지 못했어요. 다시 눌러 주세요'],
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

  const CLASS_STATE = 'from:%2Finvite-return%3Fkind%3Dclass';

  it('KKO-URL 초대장 단추는 토큰을 싣지 않고, 누를 때 "돌아오면 참여"를 적는다', () => {
    query = 'token=room-1';
    render(
      <SocialLoginButton
        variant="text"
        invite={{ kind: 'study-room', token: 'room-1', join: true }}
      />
    );

    expect(link().getAttribute('href')).not.toContain('room-1');
    // 참여하기를 누른 왕복만 돌아온 주소에 표시가 있다.
    expect(state()).toBe(`${CLASS_STATE}%26via%3Dkakao`);
    fireEvent.click(link());
    expect(readPendingInvite()).toEqual({
      kind: 'study-room',
      token: 'room-1',
      join: true,
    });
  });

  it('KKO-LOGIN /login?token= 에서 눌러도 토큰을 싣지 않고 자동 참여를 적지 않는다', () => {
    savePendingInvite({ kind: 'study-room', token: 'other', join: true });
    query = 'token=room-1';
    render(<SocialLoginButton variant="text" />);

    expect(link().getAttribute('href')).not.toContain('room-1');
    expect(state()).toBe(CLASS_STATE);
    fireEvent.click(link());
    expect(readPendingInvite()).toEqual({
      kind: 'study-room',
      token: 'room-1',
    });
  });

  it('KKO-FAIL 카카오 오류로 돌아오면 토큰 없이 돌아갈 곳만 싣고, 자동 참여 표시는 지운다', () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1', join: true });
    query = 'error=kakao_failed';
    render(<SocialLoginButton variant="text" />);

    expect(link().getAttribute('href')).not.toContain('room-1');
    expect(state()).toBe(CLASS_STATE);
    fireEvent.click(link());
    expect(readPendingInvite()).toEqual({
      kind: 'study-room',
      token: 'room-1',
    });
  });

  it('오류 없이 연 로그인 화면은 적어 둔 초대를 쓰지 않는다', () => {
    savePendingInvite({ kind: 'study-room', token: 'room-1' });
    query = '';
    render(<SocialLoginButton variant="text" />);

    expect(state()).toBeNull();
  });
});
