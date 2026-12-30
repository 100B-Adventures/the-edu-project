import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OdokgongHome } from './odokgong-home';

const state = vi.hoisted(() => ({
  member: null as null | { role: string },
  library: vi.fn(),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: state.member }),
}));
vi.mock('@/features/community/column/hooks/use-column-list', () => ({
  useColumnList: () => ({
    data: { content: [] },
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));
vi.mock('./ebook-notice-dialog', () => ({
  EbookNoticeDialog: () => null,
  MemberEbookNotice: () => null,
}));
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    feed: vi.fn().mockResolvedValue([]),
    library: () => state.library(),
  },
}));

const card = () => within(screen.getByTestId('home-step-ebook'));
const renderHome = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OdokgongHome />
    </QueryClientProvider>
  );
const buy = () => card().getByRole('link', { name: '전자책 보기' });

describe('공개 홈 첫 칸: 전자책 보유', () => {
  beforeEach(() => {
    state.member = { role: 'ROLE_STUDENT' };
    state.library.mockReset().mockResolvedValue([]);
  });

  it('T-HOME-OWN-1 비회원은 구매 버튼이고 서재를 조회하지 않는다', () => {
    state.member = null;
    renderHome();
    expect(buy()).toHaveAttribute('href', '/checkout?p=ebook');
    expect(state.library).not.toHaveBeenCalled();
  });

  it('T-HOME-OWN-2 안 산 학생은 구매 버튼이다', async () => {
    renderHome();
    await waitFor(() => expect(state.library).toHaveBeenCalled());
    expect(buy()).toHaveTextContent('전자책 구매하기');
  });

  it('T-HOME-OWN-3 산 학생은 내 서재 가기이고 쿠폰 줄은 남는다', async () => {
    state.library.mockResolvedValue([{ ebookId: 1 }]);
    renderHome();
    expect(
      await card().findByRole('link', { name: '내 서재 가기' })
    ).toHaveAttribute('href', '/library');
    expect(card().queryByText('전자책 구매하기')).toBeNull();
    expect(
      card().getByRole('link', { name: /메일로 받은 쿠폰/ })
    ).toBeVisible();
  });

  it('T-HOME-OWN-4 조회가 실패하면 구매 버튼 그대로다', async () => {
    state.library.mockRejectedValue(new Error('down'));
    renderHome();
    await waitFor(() => expect(state.library).toHaveBeenCalled());
    expect(buy()).toHaveTextContent('전자책 구매하기');
  });
});
