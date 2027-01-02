import { repository } from '@/entities/notification';
import { AppTopBar } from '@/features/app-shell/components/app-top-bar';
import { NotificationListPage } from '@/features/notifications/components/notification-list-page';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: toast,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/notifications',
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock('@/features/auth/hooks/use-auth', () => ({
  useAuth: () => ({ logout: vi.fn() }),
}));
vi.mock('@/features/profile-image/hooks/use-profile-image', () => ({
  useProfileImage: () => ({ data: undefined }),
}));
vi.mock('@/features/point/hooks/use-point', () => ({
  useMyPointWalletQuery: () => ({ data: undefined }),
}));
vi.mock('@/features/notifications/components/notification-popover', () => ({
  NotificationPopover: () => null,
}));

const item = (id: number, isRead = false) =>
  ({
    id,
    category: 'QNA',
    categoryKorean: '질문',
    message: `알림 ${id}`,
    isRead,
    relativeTime: '어제',
    targetUrl: null,
  }) as never;

const button = () => screen.getByRole('button', { name: '모두 읽음' });

const Screen = ({ page }: { page: boolean }) => (
  <>
    <AppTopBar role="ROLE_STUDENT" />
    {page && <NotificationListPage />}
  </>
);

// 시험마다 새 캐시를 쓴다. 앞 시험의 목록이 남으면 '받기 전' 상태가 없어진다.
const renderScreen = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<Screen page />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  toast.mockClear();
});

describe('모두 읽음 (상단 바와 알림 화면)', () => {
  it('B1 단추는 상단 바에 있고 화면을 옮기면 사라진다', async () => {
    vi.spyOn(repository.notification, 'getList').mockResolvedValue([item(1)]);
    const view = renderScreen();
    await screen.findByTestId('notification-row-1');
    expect(screen.getByTestId('shell-action-slot')).toContainElement(button());

    view.rerender(<Screen page={false} />);
    expect(screen.queryByRole('button', { name: '모두 읽음' })).toBeNull();
  });

  it('B1 목록을 받기 전에는 단추를 끈다', () => {
    vi.spyOn(repository.notification, 'getList').mockReturnValue(
      new Promise(() => {})
    );
    renderScreen();
    expect(button()).toBeDisabled();
  });

  it('B1 목록을 불러오지 못하면 단추를 끈다', async () => {
    vi.spyOn(repository.notification, 'getList').mockRejectedValue(
      new Error('x')
    );
    renderScreen();
    await screen.findByText('알림을 불러오지 못했어요');
    expect(button()).toBeDisabled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('B1 목록이 오래돼도 다시 읽어 새로 온 것을 읽음으로 보낸다', async () => {
    vi.spyOn(repository.notification, 'getList')
      .mockResolvedValueOnce([item(1, true)])
      .mockResolvedValue([item(1, true), item(2)]);
    const mark = vi
      .spyOn(repository.notification, 'markAsRead')
      .mockResolvedValue(undefined as never);
    renderScreen();
    await screen.findByTestId('notification-row-1');
    await userEvent.click(button());
    await waitFor(() => expect(toast).toHaveBeenCalledWith('모두 읽었어요'));
    expect(mark).toHaveBeenCalledWith([2]);
  });

  it('항목1 처리 중에는 잠겨 연타해도 한 번만 보낸다', async () => {
    vi.spyOn(repository.notification, 'getList').mockResolvedValue([item(1)]);
    const mark = vi
      .spyOn(repository.notification, 'markAsRead')
      .mockReturnValue(new Promise(() => {}));
    renderScreen();
    await screen.findByTestId('notification-row-1');
    await userEvent.dblClick(button());
    await waitFor(() => expect(mark).toHaveBeenCalled());
    expect(button()).toBeDisabled();
    await userEvent.click(button());
    expect(mark).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();
  });

  it('항목1 401 이 아닌 4xx 실패는 알리고 읽었다고 하지 않는다', async () => {
    vi.spyOn(repository.notification, 'getList').mockResolvedValue([item(1)]);
    vi.spyOn(repository.notification, 'markAsRead').mockRejectedValue(
      new AxiosError('x', 'ERR', undefined, {}, { status: 409 } as never)
    );
    renderScreen();
    await screen.findByTestId('notification-row-1');
    await userEvent.click(button());
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        '읽음으로 바꾸지 못했어요. 잠시 뒤 다시 해 주세요.'
      )
    );
    expect(toast).not.toHaveBeenCalledWith('모두 읽었어요');
    expect(button()).toBeEnabled();
  });
});
