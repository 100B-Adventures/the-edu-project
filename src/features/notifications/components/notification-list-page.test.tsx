import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationListPage } from './notification-list-page';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  markAsRead: vi.fn(),
  items: [] as unknown[],
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/notifications/hooks/use-notifications', () => ({
  useNotifications: () => ({
    data: mocks.items,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  useMarkAsRead: () => ({ mutate: mocks.markAsRead }),
}));

describe('알림 목록 화면 (6회차 QA D6-06)', () => {
  beforeEach(() => {
    mocks.push.mockClear();
    mocks.markAsRead.mockClear();
  });

  it('T-NOTI-1 읽지 않은 알림을 누르면 읽음 처리하고 이동 주소로 간다', async () => {
    mocks.items = [
      {
        id: 7,
        category: 'QNA',
        categoryKorean: '질문',
        message: '선생님이 답을 달았어요',
        isRead: false,
        relativeTime: '3분 전',
        targetUrl: '/study-rooms/760/qna',
      },
    ];
    render(<NotificationListPage />);
    await userEvent.click(screen.getByTestId('notification-row-7'));
    expect(mocks.markAsRead).toHaveBeenCalledWith([7]);
    expect(mocks.push).toHaveBeenCalledWith('/study-rooms/760/qna');
  });

  it('T-NOTI-2 알림이 없으면 빈 문구를 보이고 모두 읽음 버튼은 눌리지 않는다', () => {
    mocks.items = [];
    render(<NotificationListPage />);
    expect(screen.getByText('새 알림이 없어요')).toBeTruthy();
    expect(screen.getByRole('button', { name: '모두 읽음' })).toHaveProperty(
      'disabled',
      true
    );
  });
});
