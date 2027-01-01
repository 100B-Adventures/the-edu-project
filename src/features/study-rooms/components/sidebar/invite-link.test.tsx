import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { StudyroomSidebar } from '.';

const server = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
const idle = vi.hoisted(() => () => ({ mutate: () => {}, isPending: false }));

vi.mock('@/shared/api', () => ({
  api: { private: server, public: server, bff: {} },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
}));
vi.mock('@/shared/hooks/use-role', () => ({
  useRole: () => ({ role: 'ROLE_TEACHER' }),
}));
vi.mock('@/features/study-rooms/hooks', () => ({
  useStudentStudyRoomDetailQuery: () => ({ data: undefined }),
  useTeacherStudyRoomDetailQuery: () => ({ data: { id: 1, name: '수학방' } }),
}));
vi.mock('./services/query', () => ({
  useDeleteStudyRoom: idle,
  useUpdateStudyRoomTitle: idle,
}));
vi.mock('@/features/study-rooms/hooks/use-update-enrollment-status', () => ({
  useUpdateEnrollmentStatus: idle,
}));
vi.mock('@/features/study-rooms/hooks/use-update-thumbnail', () => ({
  useUpdateThumbnail: idle,
}));
vi.mock('./header', () => ({ StudyroomSidebarHeader: () => null }));
vi.mock('./class-links', () => ({ StudyRoomClassLinks: () => null }));
vi.mock('./groups', () => ({ StudyroomGroups: () => null }));
vi.mock('./status', () => ({
  StudyStats: () => null,
  StudyIntro: () => null,
}));
vi.mock('@/shared/components/ui', () => ({
  StudyroomStatusToggle: () => null,
  Toggle: ({ onCheckedChange }: { onCheckedChange: (v: boolean) => void }) => (
    <button
      type="button"
      onClick={() => onCheckedChange(false)}
    >
      링크 끄기
    </button>
  ),
}));

describe('옆 메뉴의 초대 링크', () => {
  it('N3 공통 알림을 그대로 쓰고, 복사에 실패해 보이는 링크 칸은 녹화에서 가린다', async () => {
    const data = { enabled: true, token: 'sample-7f3k' };
    server.get.mockResolvedValue({ status: 200, message: 'ok', data });
    server.put.mockResolvedValue({ status: 200, message: 'ok', data });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StudyroomSidebar
          studyRoomId={1}
          segment="note"
          selectedGroupId="all"
          onSelectGroup={vi.fn()}
        />
      </QueryClientProvider>
    );
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    const invite = screen.getByRole('button', { name: /학생 초대하기/ });
    await waitFor(() => expect(invite).toBeEnabled());
    await user.click(invite);
    expect(
      await screen.findByRole('textbox', { name: '학생 초대 링크' })
    ).toHaveAttribute('data-clarity-mask', 'true');
    await user.click(screen.getByRole('button', { name: '링크 끄기' }));
    await waitFor(() => expect(server.put).toHaveBeenCalled());
    // 둘째 인자 뒤에 ownNotice 설정이 붙지 않는다.
    expect(server.get.mock.calls[0]).toEqual([
      '/teacher/study-rooms/1/invitation',
    ]);
    expect(server.put.mock.calls[0]).toEqual([
      '/teacher/study-rooms/1/invitation',
      { enabled: false },
    ]);
  });
});
