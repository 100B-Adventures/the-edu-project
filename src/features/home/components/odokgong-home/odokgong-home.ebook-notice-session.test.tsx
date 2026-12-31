import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OdokgongHome } from './odokgong-home';

const state = vi.hoisted(() => ({
  status: 'loading',
  member: null as null | { id: number; role: string },
  catalog: vi.fn(),
}));

vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ member: state.member, status: state.status }),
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
vi.mock('@/features/mvp-h-slice3/api/slice3.repository', () => ({
  slice3Repository: {
    feed: vi.fn().mockResolvedValue([]),
    library: vi.fn().mockResolvedValue([]),
    publicCatalog: () => state.catalog(),
  },
}));

const client = () => new QueryClient();
const home = (queryClient: QueryClient) => (
  <QueryClientProvider client={queryClient}>
    <OdokgongHome />
  </QueryClientProvider>
);
const notice = () => screen.queryByRole('dialog', { name: '전자책 안내' });
const settle = () => act(() => new Promise((done) => setTimeout(done, 50)));

describe('3.1.11 홈 전자책 팝업과 로그인 확인', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    state.status = 'loading';
    state.member = null;
    state.catalog.mockReset().mockResolvedValue({ ebookCourseId: 1003 });
  });

  it('T-EBN-SESSION-1 확인 중에는 띄우지 않고, 학생으로 확인되면 회원 팝업이 뜬다', async () => {
    const queryClient = client();
    const view = render(home(queryClient));
    await settle();
    expect(notice()).toBeNull();
    state.status = 'authenticated';
    state.member = { id: 7, role: 'ROLE_STUDENT' };
    view.rerender(home(queryClient));
    expect(
      await screen.findByRole('dialog', { name: '전자책 안내' })
    ).toBeInTheDocument();
  });

  it('T-EBN-SESSION-2 비회원이 닫아도 회원에게는 한 번 뜨고, 같은 회원에게는 다시 안 뜬다', async () => {
    state.status = 'unauthenticated';
    const guest = render(home(client()));
    await screen.findByRole('dialog', { name: '전자책 안내' });
    fireEvent.click(screen.getAllByRole('button', { name: '닫기' })[0]!);
    guest.unmount();

    state.status = 'authenticated';
    state.member = { id: 7, role: 'ROLE_STUDENT' };
    const first = render(home(client()));
    await screen.findByRole('dialog', { name: '전자책 안내' });
    first.unmount();
    render(home(client()));
    await settle();
    expect(notice()).toBeNull();
  });

  it('T-EBN-SESSION-3 거절: 회원 확인이 서버 오류로 실패하면 비회원 팝업을 띄우지 않는다', async () => {
    state.status = 'error';
    render(home(client()));
    await settle();
    expect(notice()).toBeNull();
  });
});
