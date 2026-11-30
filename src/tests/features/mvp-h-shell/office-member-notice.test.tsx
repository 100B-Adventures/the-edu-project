import type { ReactNode } from 'react';

import { OfficeFrame } from '@/features/study-rooms/components/office/office-frame';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Notice = {
  id: number;
  title: string;
  body: string;
  pinned: boolean;
  authorName: string | null;
  regDate: string;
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
  members: vi.fn(),
  notices: vi.fn(),
  teacherList: vi.fn(),
  studentList: vi.fn(),
}));

vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useOfficeSummaryQuery: () => mocks.summary,
  useNoticesQuery: (...args: unknown[]) => mocks.notices(...args),
}));
vi.mock('@/features/study-notes/hooks', () => ({
  useGetTeacherNoteMembers: (...args: unknown[]) => mocks.members(...args),
  useGetStudentNoteMembers: (...args: unknown[]) => mocks.members(...args),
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

const student = (id: number, name: string, role = 'ROLE_STUDENT') => ({
  studentInfo: {
    id,
    name,
    email: `${name}@test.dev`,
    role,
    joinDate: '2026-11-01',
    outDate: null,
    profileImageUrl: null,
    consultationCount: 0,
    state: 'ACTIVE',
  },
});

const membersOf = (names: string[]) => ({
  data: { data: { members: names.map((n, i) => student(i + 1, n)) } },
  isError: false,
  isPending: false,
  refetch: vi.fn(),
});

const notice = (id: number, title: string): Notice => ({
  id,
  title,
  body: '본문',
  pinned: false,
  authorName: '김지훈',
  regDate: '2026-11-20T09:00:00',
});

const homework = (n: number) => ({
  data: {
    content: Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      title: `${i + 1}일차 과제`,
      deadline: '2026-12-03T23:59:00',
      deadlineLabel: 'UPCOMING' as const,
      dday: 3,
    })),
  },
  isError: false,
  isPending: false,
  refetch: vi.fn(),
});

const noticesOf = (list: Notice[]) => ({ data: list, isError: false, isPending: false });

const renderFrame = (role: 'teacher' | 'student' = 'student') =>
  render(
    <OfficeFrame
      studyRoomId={7}
      role={role}
      segment="homework"
      selectedGroupId="all"
      onSelectGroup={vi.fn()}
    >
      <div data-testid="pane">본문</div>
    </OfficeFrame>
  );

/** a 가 b 보다 DOM 에서 앞에 있다. */
const before = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('교무실 틀: 구성원 줄·공지 카드 (T-SHL-G9 / STRUCT s.room·t.room)', () => {
  beforeEach(() => {
    mocks.members.mockReturnValue(membersOf(['민서', '지우', '서준']));
    mocks.notices.mockReturnValue(noticesOf([notice(1, '3기 단톡방 열렸어요')]));
    mocks.teacherList.mockReturnValue(homework(2));
    mocks.studentList.mockReturnValue(homework(2));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('STRUCT s.room: 머리 → 구성원 줄 → 탭 줄 → 본문 → 오른쪽 칸 순서가 시안(t-room.html:75-90)과 같다', () => {
    renderFrame('student');
    const head = screen.getByRole('heading', { name: '공통수학1 · 58일 3기' });
    const strip = screen.getByTestId('office-member-strip');
    const tabs = screen.getByRole('tablist', { name: '교무실 탭' });
    const main = screen.getByTestId('office-main');
    const aside = screen.getByTestId('office-aside');
    expect(before(head, strip)).toBe(true);
    expect(before(strip, tabs)).toBe(true);
    expect(before(tabs, main)).toBe(true);
    expect(before(main, aside)).toBe(true);
    const upcoming = within(aside).getByTestId('upcoming-homework');
    const noticeCard = within(aside).getByTestId('office-notice-card');
    expect(before(upcoming, noticeCard)).toBe(true);
  });

  it('T-SHL-G9 구성원이 탭이 아니라 본문에 선생님 먼저 학생 다음으로 보이고 수가 머리 카드와 같다', () => {
    renderFrame('teacher');
    const strip = screen.getByTestId('office-member-strip');
    expect(within(strip).getByText('선생님 1 · 학생 3')).toBeTruthy();
    const teacher = within(strip).getByTestId('member-strip-teacher');
    const students = within(strip).getAllByTestId('member-strip-student');
    expect(students).toHaveLength(3);
    expect(before(teacher, students[0]!)).toBe(true);
    expect(within(teacher).getByText('김지훈')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: '구성원' })).toBeNull();
  });

  it('학부모·종료된 학생은 줄에서 빠지고, 12명을 넘으면 "+N 더 보기" 가 구성원 화면으로 잇는다', () => {
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 38 },
      noteCount: 12,
    };
    const names = Array.from({ length: 30 }, (_, i) => `학생${i}`);
    const res = membersOf(names);
    res.data.data.members[0] = student(99, '학부모', 'ROLE_PARENT');
    mocks.members.mockReturnValue(res);
    renderFrame('teacher');
    const strip = screen.getByTestId('office-member-strip');
    expect(within(strip).queryByText('학부모')).toBeNull();
    expect(within(strip).getAllByTestId('member-strip-student')).toHaveLength(12);
    const more = within(strip).getByTestId('member-strip-more');
    expect(more.textContent).toContain('+26');
    expect(more.getAttribute('href')).toBe('/study-rooms/7/member');
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 12,
    };
  });

  it('구성원 응답이 실패하면 다시 불러오기 버튼이 refetch 를 부른다(죽은 버튼 방지)', () => {
    const refetch = vi.fn();
    mocks.members.mockReturnValue({ data: undefined, isError: true, isPending: false, refetch });
    renderFrame('student');
    const strip = screen.getByTestId('office-member-strip');
    fireEvent.click(within(strip).getByRole('button', { name: '다시 불러오기' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('오른쪽 공지 카드는 최근 공지 1건을 보이고 누르면 공지 탭으로 간다', () => {
    mocks.notices.mockReturnValue(noticesOf([notice(1, '3기 단톡방 열렸어요'), notice(2, '버퍼 쿠폰 쓰는 법')]));
    renderFrame('student');
    const card = screen.getByTestId('office-notice-card');
    expect(within(card).getByText('3기 단톡방 열렸어요')).toBeTruthy();
    expect(within(card).queryByText('버퍼 쿠폰 쓰는 법')).toBeNull();
    const link = within(card).getByRole('link');
    expect(link.getAttribute('href')).toBe('/study-rooms/7/notice');
  });

  it('과제도 공지도 0건이면 오른쪽 칸을 그리지 않고, 공지만 있어도 칸은 열린다', () => {
    mocks.studentList.mockReturnValue(homework(0));
    mocks.notices.mockReturnValue(noticesOf([]));
    const first = renderFrame('student');
    expect(screen.queryByTestId('office-aside')).toBeNull();
    first.unmount();
    mocks.notices.mockReturnValue(noticesOf([notice(1, '공지 하나')]));
    renderFrame('student');
    expect(screen.getByTestId('office-aside')).toBeTruthy();
    expect(screen.queryByTestId('upcoming-homework')).toBeNull();
    expect(screen.getByTestId('office-notice-card')).toBeTruthy();
  });

  it('머리 카드에 방 그림과 방 종류 라벨이 있다(학생 1명이면 1:1, 그 외 교무실)', () => {
    mocks.summary.data = {
      roomName: '민서 1:1',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 1 },
      noteCount: 2,
    };
    renderFrame('student');
    expect(screen.getByTestId('office-header-art')).toBeTruthy();
    expect(screen.getByText('스터디룸 · 1:1 수업')).toBeTruthy();
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 12,
    };
  });
});
