import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLogout } from './use-auth';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('@/entities/member', () => ({
  getCurrentMemberOptions: vi.fn(),
  repository: { member: { logout: vi.fn().mockResolvedValue(null) } },
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({}),
}));
vi.mock('@/store', () => ({
  useMemberStore: () => ({ clearMember: vi.fn() }),
}));

describe('로그아웃', () => {
  it('적어 둔 초대를 지운다', async () => {
    savePendingInvite({ kind: 'study-room', token: 'tk-1' });
    const { result } = renderHook(() => useLogout(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={new QueryClient()}>
          {children}
        </QueryClientProvider>
      ),
    });

    await act(() => result.current.mutateAsync());
    expect(readPendingInvite()).toBeNull();
  });
});
