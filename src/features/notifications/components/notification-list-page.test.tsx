import { setShellActionSlot } from '@/features/app-shell/model/shell-action';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationListPage } from './notification-list-page';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  markAsRead: vi.fn(),
  items: [] as unknown[],
  isLoading: false,
  toast: vi.fn(),
}));

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/notifications/hooks/use-notifications', () => ({
  useNotifications: () => ({
    data: mocks.items,
    isLoading: mocks.isLoading,
    error: null,
    refetch: () => Promise.resolve({ data: mocks.items, isError: false }),
  }),
  useMarkAsRead: () => ({
    mutate: mocks.markAsRead,
    mutateAsync: mocks.markAsRead,
  }),
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));

describe('알림 목록 화면 (6회차 QA D6-06)', () => {
  beforeEach(() => {
    mocks.push.mockClear();
    mocks.markAsRead.mockClear();
    mocks.toast.mockClear();
    mocks.isLoading = false;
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

  const note = (id: number, extra: object) => ({
    id,
    category: 'QNA',
    categoryKorean: '질문/답변',
    message: `알림 ${id}`,
    isRead: true,
    relativeTime: '어제',
    ...extra,
  });

  it('T-NOTI-2 알림이 없으면 빈 문구를 보이고 모두 읽음은 알림만 띄운다(시안 noti)', async () => {
    mocks.items = [];
    render(<NotificationListPage />);
    expect(screen.getByText('새 알림이 없어요')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '모두 읽음' }));
    expect(mocks.markAsRead).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith('모두 읽었어요');
  });

  it('D1 모두 읽음은 상단 바 오른쪽 자리에 있고 안 읽은 것을 한 번에 읽는다', async () => {
    const slot = document.body.appendChild(document.createElement('div'));
    setShellActionSlot(slot);
    mocks.items = [note(1, { isRead: false }), note(2, {})];
    const view = render(<NotificationListPage />);
    const button = screen.getByRole('button', { name: '모두 읽음' });
    expect(slot).toContainElement(button);
    await userEvent.click(button);
    expect(mocks.markAsRead).toHaveBeenCalledWith([1]);
    view.unmount();
    setShellActionSlot(null);
    slot.remove();
  });

  it('D1 상단 바가 없으면 목록보다 앞에 둔다', () => {
    mocks.items = [note(1, { isRead: false })];
    render(<NotificationListPage />);
    const button = screen.getByRole('button', { name: '모두 읽음' });
    expect(
      button.compareDocumentPosition(screen.getByTestId('notification-list')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('D2 줄은 흰 바탕이고 안 읽음은 점과 읽어 주는 글로 알린다', () => {
    mocks.items = [note(1, { isRead: false }), note(2, {})];
    render(<NotificationListPage />);
    const unread = screen.getByTestId('notification-row-1');
    expect(unread.className).not.toContain('bg-orange');
    expect(unread).toHaveTextContent('안 읽음');
    expect(screen.getByTestId('notification-row-2')).not.toHaveTextContent(
      '안 읽음'
    );
  });

  it.each([
    ['PIN_ADDED', '노트 핀', '핀이 도착했어요', 'pencil'],
    ['STUDY_ROOM', '', '선생님이 수업에 초대했어요', 'school'],
    ['STUDY_ROOM', '스터디룸 초대', '학생이 수락했어요', 'users'],
    ['STUDY_ROOM', '', '자리가 없어 연결하지 못한 요청이 있어요', 'lock'],
    ['HOMEWORK', '과제', '과제가 올라왔어요', 'file-text'],
    ['SYSTEM', '서비스 알림', '점검 안내', 'bell'],
    ['HOMEWORK', '과제', '[초대 특강반] 수락 과제가 올라왔어요', 'file-text'],
    ['TEACHING_NOTE', '수업노트', '초대 대비반 새 수업노트', 'file-text'],
    [
      'STUDY_ROOM',
      '스터디룸 초대',
      '[자리가 없는 학생] 스터디룸 초대가 승인되었습니다.',
      'users',
    ],
    ['STUDY_ROOM', '선생님 메시지', '수락했어요?', 'pencil'],
    ['SYSTEM', '응원', '응원이 왔어요', 'heart'],
    ['QNA', '해결', '질문이 해결됐어요', 'circle-check'],
  ])('D2 %s %s "%s" 의 아이콘', (category, categoryKorean, message, icon) => {
    mocks.items = [note(3, { category, categoryKorean, message })];
    render(<NotificationListPage />);
    expect(
      screen.getByTestId('notification-row-3').querySelector(`.lucide-${icon}`)
    ).not.toBeNull();
  });

  it('D8 불러오는 동안 여러 칸 뼈대를 보인다', () => {
    mocks.isLoading = true;
    mocks.items = [];
    render(<NotificationListPage />);
    const skeleton = screen.getByRole('status', { name: '불러오는 중' });
    expect(skeleton.querySelectorAll('.animate-pulse').length).toBeGreaterThan(
      4
    );
  });
});
