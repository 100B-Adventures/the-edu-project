import type { ReactNode } from 'react';

import { useMemberStore } from '@/store';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWithdraw } from '../../settings/hooks/use-withdraw';
import { useLogout } from './use-auth';

vi.mock('@/entities/member', () => ({
  repository: {
    member: {
      logout: vi.fn().mockResolvedValue(undefined),
      withdraw: vi.fn().mockResolvedValue(undefined),
    },
  },
  getCurrentMemberOptions: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

const seed = (memberId: number | null) => {
  window.localStorage.setItem('odokgong.level.guest-token', 'token-1');
  window.localStorage.setItem(
    'odokgong.level.owner',
    JSON.stringify({ token: 'token-1', memberId })
  );
  window.localStorage.setItem('odokgong.level.resume-v1', '{}');
};
const logout = async () => {
  const client = new QueryClient();
  const { result } = renderHook(() => useLogout(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await act(async () => {
    await result.current.mutateAsync();
  });
};

const LEFT = [
  'odokgong.just-connected',
  'odok:pending-invite',
  'odok:join-on-return',
];
const seedInvite = () =>
  LEFT.forEach((key) => window.sessionStorage.setItem(key, '{}'));
const leftovers = () =>
  LEFT.filter((key) => window.sessionStorage.getItem(key) !== null);

describe('B2 로그아웃과 이 기기의 레벨 테스트', () => {
  beforeEach(() => window.localStorage.clear());

  it('회원이 주인인 토큰과 저장본을 버린다', async () => {
    seed(1);
    await logout();
    expect(
      window.localStorage.getItem('odokgong.level.guest-token')
    ).toBeNull();
    expect(window.localStorage.getItem('odokgong.level.resume-v1')).toBeNull();
  });

  it('KKO-OUT 로그아웃은 연결 안내와 적어 둔 초대를 지운다', async () => {
    seedInvite();
    await logout();
    expect(leftovers()).toEqual([]);
  });

  it('KKO-WITHDRAW 탈퇴도 연결 안내와 적어 둔 초대를 지운다', async () => {
    seedInvite();
    const client = new QueryClient();
    const { result } = renderHook(() => useWithdraw(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await result.current.mutateAsync();
    });
    expect(leftovers()).toEqual([]);
  });

  it('아직 이어받지 않은 비회원 것은 남긴다', async () => {
    seed(null);
    await logout();
    expect(window.localStorage.getItem('odokgong.level.guest-token')).toBe(
      'token-1'
    );
  });

  it('K6 탈퇴해도 주인 있는 토큰·저장본·실전편 사진을 지운다', async () => {
    seed(1);
    window.sessionStorage.setItem('odok-level-photo-resume', '{"testId":7}');
    const client = new QueryClient();
    const { result } = renderHook(() => useWithdraw(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await result.current.mutateAsync();
    });
    expect(
      window.localStorage.getItem('odokgong.level.guest-token')
    ).toBeNull();
    expect(window.sessionStorage.getItem('odok-level-photo-resume')).toBeNull();
  });

  it('N5 탈퇴하면 그 회원의 못 이은 토큰만 지운다', async () => {
    useMemberStore.setState({ member: { id: 1 } as never });
    window.localStorage.setItem(
      'odokgong.level.unclaimed',
      JSON.stringify([
        { token: 'mine', memberId: 1 },
        { token: 'theirs', memberId: 2 },
      ])
    );
    const client = new QueryClient();
    const { result } = renderHook(() => useWithdraw(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await result.current.mutateAsync();
    });
    const left = window.localStorage.getItem('odokgong.level.unclaimed');
    expect(left).not.toContain('mine');
    expect(left).toContain('theirs');
  });
});
