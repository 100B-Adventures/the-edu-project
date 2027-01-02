import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { useShellNav } from '../hooks/use-shell-nav';
import { AppTabBar } from './app-tab-bar';

const push = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
const fetchRooms = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/teacher',
  useRouter: () => ({ push }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toast,
}));
// 조회 상태(실패, 다시 부르는 중, 성공)가 진짜로 바뀌게 실제 조회기를 쓴다.
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', async () => {
  const { useQuery } = await import('@tanstack/react-query');
  return {
    useTeacherDashboardStudyRoomListQuery: () =>
      useQuery({ queryKey: ['rooms'], queryFn: fetchRooms, retry: false }),
  };
});
vi.mock('../hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: undefined }),
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => true,
  isMvpHSliceEnabled: () => true,
}));

const Tabs = () => <AppTabBar items={useShellNav('ROLE_TEACHER').tabs} />;
const NAME = '교무실, 수업을 불러오지 못했어요. 눌러서 다시 불러오기';

const openFailed = async () => {
  vi.clearAllMocks();
  fetchRooms.mockRejectedValueOnce(new Error('조회 실패'));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Tabs />
    </QueryClientProvider>
  );
  return screen.findByRole('button', { name: NAME });
};

describe('실패한 탭을 다시 눌렀을 때', () => {
  test('다시 부르는 동안 같은 단추가 남아 초점을 잃지 않는다', async () => {
    const office = await openFailed();
    let finish: (rooms: { id: number }[]) => void = () => {};
    fetchRooms.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    office.focus();
    fireEvent.click(office);

    await waitFor(() => expect(office).toHaveAttribute('aria-busy', 'true'));
    expect(office).toBeInTheDocument();
    expect(office).not.toBeDisabled();
    expect(document.activeElement).toBe(office);
    fireEvent.click(office);
    expect(fetchRooms).toHaveBeenCalledTimes(2);

    finish([{ id: 7 }]);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/study-rooms/7/note')
    );
  });

  test('불러오는 데 성공했는데 수업이 없으면 실패라고 하지 않는다', async () => {
    const office = await openFailed();
    fetchRooms.mockResolvedValueOnce([]);
    office.focus();
    fireEvent.click(office);

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith('아직 수업이 없어요')
    );
    expect(toast).not.toHaveBeenCalledWith(
      '수업을 불러오지 못했어요. 다시 눌러 주세요.'
    );
    expect(push).not.toHaveBeenCalled();
    // 누른 칸은 사라진다. 초점이 문서 처음으로 돌아가지 않고 남은 첫 칸에 있다.
    await waitFor(() => expect(office).not.toBeInTheDocument());
    expect(document.activeElement).toBe(screen.getAllByRole('link')[0]);
  });
});
