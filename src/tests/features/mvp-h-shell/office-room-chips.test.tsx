import type { ReactNode } from 'react';

import { OfficeFrame } from '@/features/study-rooms/components/office/office-frame';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  summary: {
    data: {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 12,
    } as unknown,
    error: null as unknown,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  },
  teacherList: vi.fn(),
  studentList: vi.fn(),
}));

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useOfficeSummaryQuery: () => mocks.summary,
  useRoomLecturesQuery: () => ({ data: undefined }),
  useNoticesQuery: () => ({ data: undefined, isError: false, isPending: true }),
}));
vi.mock('@/features/study-notes/hooks', () => ({
  useGetTeacherNoteMembers: () => ({
    data: undefined,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  }),
  useGetStudentNoteMembers: () => ({
    data: undefined,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('@/features/dashboard/hooks/use-student-dashboard-query', () => ({
  useStudentDashboardStudyRoomListQuery: () => ({ data: [] }),
}));
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({
    data: [
      { id: 760, name: '공통수학1' },
      { id: 760, name: '공통수학1' },
      { id: 761, name: '공통수학2' },
    ],
  }),
}));
vi.mock('@/features/homework/hooks/teacher/useTeacherHomeworkQuries', () => ({
  useGetTeacherHomeworkList: (...args: unknown[]) => mocks.teacherList(...args),
}));
vi.mock('@/features/homework/hooks/student/useStudentHomeworkQuries', () => ({
  useGetStudentHomeworkList: (...args: unknown[]) => mocks.studentList(...args),
}));
vi.mock('@/features/study-rooms/components/sidebar', () => ({
  StudyroomSidebar: () => null,
}));
vi.mock('next/link', () => ({
  useLinkStatus: () => ({ pending: false }),
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a
      href={href}
      {...rest}
    >
      {children}
    </a>
  ),
}));

describe('교무실 방 전환 칩 (시안 t-room.html .sj)', () => {
  beforeEach(() => {
    mocks.teacherList.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      refetch: vi.fn(),
    });
    mocks.studentList.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      refetch: vi.fn(),
    });
  });
  afterEach(cleanup);

  it('T-ROOM-C1 선생님 방 목록이 학생마다 한 줄씩 와도 같은 방 칩은 하나만 그린다', () => {
    render(
      <OfficeFrame
        studyRoomId={760}
        role="teacher"
        segment="note"
        selectedGroupId="all"
        onSelectGroup={() => {}}
      >
        <div />
      </OfficeFrame>
    );
    const chips = screen.getByTestId('room-switch-chips');
    expect(chips.querySelectorAll('a')).toHaveLength(2);
  });
});
