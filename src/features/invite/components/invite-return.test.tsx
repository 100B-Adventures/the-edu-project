import { StrictMode } from 'react';

import {
  readPendingInvite,
  savePendingInvite,
} from '@/features/invite/lib/pending-invite';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { InviteReturn } from './invite-return';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const openPage = vi.hoisted(() => vi.fn());
vi.mock('@/features/invite/lib/open-token-page', () => ({
  openTokenPage: openPage,
}));

const show = () =>
  render(
    <StrictMode>
      <InviteReturn />
    </StrictMode>
  );

beforeEach(() => {
  window.sessionStorage.clear();
  router.replace.mockReset();
  openPage.mockReset();
});

describe('초대로 돌아오는 길', () => {
  it.each([
    ['teacher' as const, '/invite/tk-1'],
    ['study-room' as const, '/invite?token=tk-1'],
  ])('%s 초대는 보던 화면으로 한 번 보내고 지운다', async (kind, path) => {
    savePendingInvite({ kind, token: 'tk-1' });
    show();

    // 토큰 주소는 새 문서로 연다.
    await waitFor(() => expect(openPage).toHaveBeenCalledWith(path));
    expect(openPage).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
    expect(readPendingInvite()).toBeNull();
  });

  it('적어 둔 초대가 없거나 30분이 지났으면 안내를 보이고 옮기지 않는다', async () => {
    window.sessionStorage.setItem(
      'odok:pending-invite',
      JSON.stringify({
        kind: 'teacher',
        token: 'tk-1',
        savedAt: Date.now() - 31 * 60 * 1000,
      })
    );
    show();

    expect(
      await screen.findByText('받았던 초대 링크를 다시 열어 주세요')
    ).toBeInTheDocument();
    expect(openPage).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
