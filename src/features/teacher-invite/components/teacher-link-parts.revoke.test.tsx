import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { InviteLink } from './teacher-link-parts';

const toast = vi.hoisted(() => vi.fn());
const hook = vi.hoisted(() => ({
  onRevoked: undefined as ((connected: boolean | null) => void) | undefined,
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toast,
}));
vi.mock('../hooks/use-teacher-invite-link', () => ({
  useTeacherInviteLink: (options: {
    onRevoked: (connected: boolean | null) => void;
  }) => {
    hook.onRevoked = options.onRevoked;
    return {
      invite: null,
      expired: false,
      issue: { isPending: false, mutate: vi.fn() },
      revoke: { isPending: false, mutate: vi.fn() },
    };
  },
}));

describe('취소 뒤 알림', () => {
  it('연결 상태만 못 읽었으면 취소 요청을 보냈다고 알린다', () => {
    render(<InviteLink surface="my_page" />);

    hook.onRevoked?.(null);

    expect(toast).toHaveBeenCalledWith(
      '취소 요청은 보냈어요. 선생님이 이미 연결됐는지는 잠시 뒤 다시 확인해 주세요',
      { plain: true }
    );
  });
});
