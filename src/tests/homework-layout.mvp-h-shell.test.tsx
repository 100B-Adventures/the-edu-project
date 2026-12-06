import HomeworkLayout from '@/app/(private)/study-rooms/[id]/homework/layout';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  role: 'ROLE_STUDENT' as string,
  shell: true,
  path: '/study-rooms/759/homework/716',
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '759' }),
  usePathname: () => mocks.path,
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/shared/hooks/use-role', () => ({
  useRole: () => ({ role: mocks.role, isLoading: false }),
}));
vi.mock('@/shared/lib/mvp-h-slice', () => ({
  isMvpHShellEnabled: () => mocks.shell,
}));
vi.mock('@/features/dashboard/studynote/components/back-link', () => ({
  default: () => null,
}));
vi.mock('@/features/homework/components/homework-tab-shell', () => ({
  HomeworkTabShell: () => null,
}));
vi.mock('@/features/study-notes/components/study-note-tab', () => ({
  StudyNoteTab: () => null,
}));
vi.mock('@/features/study-rooms/components/sidebar', () => ({
  StudyroomSidebar: () => null,
}));

const renderLayout = () =>
  render(
    <HomeworkLayout>
      <p>과제 본문</p>
    </HomeworkLayout>
  );

describe('스터디룸 과제 layout 역할 가드', () => {
  afterEach(() => {
    mocks.replace.mockReset();
    mocks.role = 'ROLE_STUDENT';
    mocks.shell = true;
    mocks.path = '/study-rooms/759/homework/716';
  });

  it('T-HW-SHELL-1 셸이 켜지면 학생이 과제를 열고 수업노트로 튕기지 않는다', () => {
    renderLayout();
    expect(screen.getByText('과제 본문')).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('T-HW-SHELL-2 셸이 꺼지면 mvp-g 대로 학생 과제를 숨긴다', () => {
    mocks.shell = false;
    renderLayout();
    expect(screen.queryByText('과제 본문')).not.toBeInTheDocument();
    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/759/note');
  });

  it('T-HW-SHELL-4 셸이 켜지면 과제 목록은 교무실 틀 안에서 본문만 그린다(옛 방 카드·탭을 또 그리지 않는다)', () => {
    mocks.path = '/study-rooms/759/homework';
    const { container } = renderLayout();
    expect(screen.getByText('과제 본문')).toBeInTheDocument();
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild?.tagName).toBe('P');
  });

  it('T-HW-SHELL-3 셸이 켜져도 학부모는 과제를 숨긴다', () => {
    mocks.role = 'ROLE_PARENT';
    renderLayout();
    expect(mocks.replace).toHaveBeenCalledWith('/study-rooms/759/note');
  });
});
