import { shellKeys } from '@/entities/shell';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  useTeacherInviteLink,
  useTeacherInviteState,
} from './use-teacher-invite-link';

const repository = vi.hoisted(() => ({
  state: vi.fn(),
  issue: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock('@/entities/teacher-invite', () => ({
  teacherInviteRepository: repository,
}));
vi.mock('@/store', () => ({
  useMemberStore: (selector: (state: object) => unknown) =>
    selector({ member: { id: 1 } }),
}));

const setup = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { invalidate, wrapper };
};

describe('선생님 초대 링크', () => {
  beforeEach(() => vi.clearAllMocks());

  it('선생님이 연결된 것을 알게 되면 학생 구분을 다시 읽게 한다', async () => {
    repository.state.mockResolvedValue({ mode: 'CONNECTED' });
    const { invalidate, wrapper } = setup();
    renderHook(() => useTeacherInviteState(), { wrapper });

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: shellKeys.track() })
    );
  });

  it('취소 뒤 연결 상태를 못 읽으면 취소됐다고 단정하지 않는다', async () => {
    repository.revoke.mockResolvedValue(undefined);
    repository.state.mockRejectedValue(new Error('조회 실패'));
    const onRevoked = vi.fn();
    const { wrapper } = setup();
    const { result } = renderHook(() => useTeacherInviteLink({ onRevoked }), {
      wrapper,
    });

    result.current.revoke.mutate();

    await waitFor(() => expect(onRevoked).toHaveBeenCalledWith(null));
  });
});
