import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLogout } from './use-auth';

vi.mock('@/entities/member', () => ({
  repository: { member: { logout: vi.fn().mockResolvedValue(undefined) } },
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

  it('아직 이어받지 않은 비회원 것은 남긴다', async () => {
    seed(null);
    await logout();
    expect(window.localStorage.getItem('odokgong.level.guest-token')).toBe(
      'token-1'
    );
  });
});
