import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { useCurrentMember } from './use-current-member';

const mocks = vi.hoisted(() => ({
  member: { id: 11, role: 'ROLE_STUDENT' },
  sync: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock('@/entities/member', () => ({
  useCoreCurrentMember: () => ({
    data: mocks.member,
    isError: false,
    isFetched: true,
  }),
}));
vi.mock('@/store', () => ({
  useMemberStore: () => ({ setMember: vi.fn() }),
}));
vi.mock('@/shared/lib/analytics/funnel', () => ({
  syncFunnelMember: mocks.sync,
}));

describe('회원을 읽으면 측정 중복 기록의 주인을 맞춘다', () => {
  beforeEach(() => mocks.sync.mockReset());

  test('회원이 바뀌면 새 번호로 다시 부른다', () => {
    const view = renderHook(() => useCurrentMember(true));
    expect(mocks.sync).toHaveBeenLastCalledWith(11);
    mocks.member = { id: 12, role: 'ROLE_STUDENT' };
    view.rerender();
    expect(mocks.sync).toHaveBeenLastCalledWith(12);
  });
});
