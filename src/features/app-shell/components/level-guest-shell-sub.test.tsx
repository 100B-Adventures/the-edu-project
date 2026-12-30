import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LevelGuestShell } from './level-guest-shell';

vi.mock('next/navigation', () => ({ usePathname: () => '/level' }));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: undefined }),
}));
vi.mock('../hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));

const Page = () => {
  useShellSub('오독공 1기');
  return <p>본문</p>;
};

describe('비회원 레벨 테스트 머리 부제(디자인 비교 D3)', () => {
  test('화면이 올린 기수 이름을 그대로 쓰고 고정 기수·시작일을 쓰지 않는다', () => {
    render(
      <LevelGuestShell>
        <Page />
      </LevelGuestShell>
    );
    expect(screen.getByTestId('level-guest-topbar')).toHaveTextContent(
      '오독공 1기'
    );
    expect(screen.queryByText(/4기|11\/24/)).toBeNull();
  });
});
