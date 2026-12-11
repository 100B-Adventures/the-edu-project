import type { ReactNode } from 'react';

import { OfficeFrame } from '@/features/study-rooms/components/office/office-frame';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Item = {
  id: number;
  title: string;
  deadline: string;
  deadlineLabel: 'UPCOMING' | 'TODAY' | 'OVERDUE';
  dday: number;
};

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
  useTeacherDashboardStudyRoomListQuery: () => ({ data: [] }),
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

const item = (
  id: number,
  title: string,
  deadline: string,
  label: Item['deadlineLabel'] = 'UPCOMING',
  dday = 3
): Item => ({
  id,
  title,
  deadline,
  deadlineLabel: label,
  dday,
});

const loaded = (content: Item[]) => ({
  data: { content },
  isError: false,
  isPending: false,
  refetch: vi.fn(),
});

const renderFrame = (
  role: 'teacher' | 'student' = 'teacher',
  segment = 'homework'
) =>
  render(
    <OfficeFrame
      studyRoomId={7}
      role={role}
      segment={segment}
      selectedGroupId="all"
      onSelectGroup={vi.fn()}
    >
      <div data-testid="pane">본문</div>
    </OfficeFrame>
  );

/** a 가 b 보다 DOM 에서 앞에 있다. */
const before = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('교무실 틀: 다가오는 과제 (T-SHL-G10 / STRUCT t.room)', () => {
  beforeEach(() => {
    mocks.teacherList.mockReturnValue(loaded([]));
    mocks.studentList.mockReturnValue(loaded([]));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('STRUCT t.room: 틀·탭 줄·다가오는 과제 칸이 있고, 위에서 아래·왼쪽에서 오른쪽 순서가 시안과 같다', () => {
    mocks.teacherList.mockReturnValue(
      loaded([item(1, '3강 영상', '2026-12-03T23:59:00', 'TODAY', 0)])
    );
    renderFrame();

    const frame = screen.getByTestId('office-frame');
    const header = frame.querySelector('section');
    const tabs = screen.getByRole('tablist', { name: '교무실 탭' });
    const main = screen.getByTestId('office-main');
    const aside = screen.getByTestId('office-aside');
    const upcoming = screen.getByTestId('upcoming-homework');

    expect(header).not.toBeNull();
    expect(screen.getByText('다가오는 과제')).toBeInTheDocument();
    expect(aside).toContainElement(upcoming);
    // 위→아래: 머리 카드, 탭 줄, 본문 줄 / 왼→오른: 본문, 다가오는 과제 칸
    expect(before(header as Element, tabs)).toBe(true);
    expect(before(tabs, main)).toBe(true);
    expect(before(main, aside)).toBe(true);
    expect(frame).toContainElement(main);
  });

  it('마감 있는 과제가 0건이면 다가오는 과제 카드에 빈 상태를 남긴다', () => {
    renderFrame();
    expect(screen.getByTestId('office-aside')).toBeInTheDocument();
    expect(screen.getByTestId('upcoming-homework-empty')).toHaveTextContent(
      '다가오는 과제가 없어요'
    );
    expect(screen.getByTestId('pane')).toBeInTheDocument();
  });

  it('5건이면 지난 마감은 빼고 가까운 날짜순 3줄만 보이고, 누르면 과제 상세로 간다', () => {
    mocks.teacherList.mockReturnValue(
      loaded([
        item(5, '다섯째', '2026-12-09T23:59:00', 'UPCOMING', 8),
        item(1, '지난 과제', '2026-11-20T23:59:00', 'OVERDUE', -11),
        item(3, '셋째', '2026-12-05T23:59:00', 'UPCOMING', 4),
        item(2, '첫째', '2026-12-01T23:59:00', 'TODAY', 0),
        item(4, '넷째', '2026-12-07T23:59:00', 'UPCOMING', 6),
        item(6, '둘째', '2026-12-03T10:00:00', 'UPCOMING', 2),
      ])
    );
    renderFrame();

    const links = within(screen.getByTestId('upcoming-homework'))
      .getAllByRole('link')
      .filter((a) => a.getAttribute('data-testid') !== 'upcoming-homework-all');
    expect(screen.getByTestId('upcoming-homework-all')).toHaveAttribute(
      'href',
      '/study-rooms/7/homework'
    );
    expect(links.map((a) => a.textContent)).toEqual([
      '첫째오늘 마감 · 12/01 23:59',
      '둘째D-2 · 12/03 10:00',
      '셋째D-4 · 12/05 23:59',
    ]);
    expect(links[0]).toHaveAttribute('href', '/study-rooms/7/homework/2');
  });

  it('학생은 학생 과제 목록만, 선생님은 선생님 과제 목록만 부른다(권한 없는 쪽 403 방지)', () => {
    renderFrame('student');
    expect(mocks.studentList).toHaveBeenLastCalledWith(
      7,
      expect.objectContaining({ sortKey: 'DEADLINE_IMMINENT' }),
      true
    );
    expect(mocks.teacherList).toHaveBeenLastCalledWith(
      7,
      expect.anything(),
      false
    );
  });

  it('방 구성원이 아니면(403) 과제를 요청하지 않고 칸도 없다', () => {
    const prev = { ...mocks.summary };
    mocks.summary.data = undefined;
    mocks.summary.isError = true;
    mocks.summary.error = { response: { status: 403 } };
    renderFrame();
    expect(mocks.teacherList).toHaveBeenLastCalledWith(
      7,
      expect.anything(),
      false
    );
    expect(screen.queryByTestId('office-aside')).toBeNull();
    Object.assign(mocks.summary, prev);
  });

  it('불러오기 실패면 칸 안에 다시 불러오기가 있다', () => {
    const refetch = vi.fn();
    mocks.teacherList.mockReturnValue({
      data: undefined,
      isError: true,
      isPending: false,
      refetch,
    });
    renderFrame();
    screen.getByRole('button', { name: '다시 불러오기' }).click();
    expect(refetch).toHaveBeenCalled();
  });

  it('1:1 수업 화면(lesson)에는 오른쪽 칸을 얹지 않는다', () => {
    mocks.teacherList.mockReturnValue(
      loaded([item(1, 'a', '2026-12-03T23:59:00')])
    );
    renderFrame('teacher', 'lesson');
    expect(screen.queryByTestId('office-aside')).toBeNull();
  });
});
