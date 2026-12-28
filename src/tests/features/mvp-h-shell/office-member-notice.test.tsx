import type { ReactNode } from 'react';

import { pickStripStudents } from '@/features/study-rooms/components/office/member-strip-model';
import { OfficeFrame } from '@/features/study-rooms/components/office/office-frame';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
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
  lectures: vi.fn(),
  course: null as string | null,
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams(mocks.course ? `course=${mocks.course}` : ''),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/study-rooms/7/note',
}));

vi.mock('@/features/qna/components/detail/teacher-qna-cards', () => ({
  StudentQnaCards: () => <div data-testid="qna-cards-stub" />,
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useOfficeSummaryQuery: () => mocks.summary,
  useRoomLecturesQuery: () => ({ data: mocks.lectures() }),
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

const noticesOf = (list: Notice[]) => ({
  data: list,
  isError: false,
  isPending: false,
  refetch: vi.fn(),
});

const renderFrame = (
  role: 'teacher' | 'student' = 'student',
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

vi.mock(
  '@/features/study-rooms/components/office/teacher-ops-previews',
  () => ({
    LatestLectureRow: ({ lecture }: { lecture: { lessonId: number } }) => (
      <div data-testid="ops-latest-lecture">{lecture.lessonId}</div>
    ),
    PendingQuestionList: () => <ul data-testid="ops-pending-questions" />,
  })
);

describe('교무실 틀: 구성원 줄·공지 카드 (T-SHL-G9 / STRUCT s.room·t.room)', () => {
  beforeEach(() => {
    mocks.members.mockReturnValue(membersOf(['민서', '지우', '서준']));
    mocks.notices.mockReturnValue(
      noticesOf([notice(1, '3기 단톡방 열렸어요')])
    );
    mocks.teacherList.mockReturnValue(homework(2));
    mocks.studentList.mockReturnValue(homework(2));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('STRUCT s.room: 머리 → 구성원 줄 → 본문 → 오른쪽 칸 순서이고 학생은 탭이 없다(AC-89a)', () => {
    renderFrame('student');
    const head = screen.getByRole('heading', { name: '공통수학1 · 58일 3기' });
    const strip = screen.getByTestId('office-member-strip');
    const main = screen.getByTestId('office-main');
    const aside = screen.getByTestId('office-aside');
    expect(before(head, strip)).toBe(true);
    expect(screen.queryByRole('tablist', { name: '교무실 탭' })).toBeNull();
    expect(before(strip, main)).toBe(true);
    expect(screen.getByTestId('office-back-overview')).toHaveAttribute(
      'href',
      '/study-rooms/7/note'
    );
    expect(before(main, aside)).toBe(true);
    const upcoming = within(aside).getByTestId('upcoming-homework');
    const noticeCard = within(aside).getByTestId('office-notice-card');
    expect(before(upcoming, noticeCard)).toBe(true);
  });

  it('T-SHL-G9b 학생 한 화면(note)에는 강의·과제·공지·질문·구성원이 모두 있고 질문 전체 보기가 qna 로 간다(AC-89a·80g)', () => {
    renderFrame('student', 'note');
    expect(screen.getByTestId('pane')).toBeTruthy();
    expect(screen.getByTestId('upcoming-homework')).toBeTruthy();
    expect(screen.getByTestId('office-notice-card')).toBeTruthy();
    expect(screen.getByTestId('office-member-strip')).toBeTruthy();
    expect(screen.getByTestId('office-qna-section')).toBeTruthy();
    expect(screen.getByTestId('office-qna-all')).toHaveAttribute(
      'href',
      '/study-rooms/7/qna'
    );
    expect(screen.queryByRole('tablist')).toBeNull();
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
    expect(within(strip).getAllByTestId('member-strip-student')).toHaveLength(
      12
    );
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
    mocks.members.mockReturnValue({
      data: undefined,
      isError: true,
      isPending: false,
      refetch,
    });
    renderFrame('student');
    const strip = screen.getByTestId('office-member-strip');
    fireEvent.click(
      within(strip).getByRole('button', { name: '다시 불러오기' })
    );
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('오른쪽 공지 카드는 최근 공지 1건을 보이고 누르면 공지 탭으로 간다', () => {
    mocks.notices.mockReturnValue(
      noticesOf([
        notice(1, '3기 단톡방 열렸어요'),
        notice(2, '버퍼 쿠폰 쓰는 법'),
      ])
    );
    renderFrame('student');
    const card = screen.getByTestId('office-notice-card');
    expect(within(card).getByText('3기 단톡방 열렸어요')).toBeTruthy();
    expect(within(card).getByTestId('office-notice-body')).toHaveTextContent(
      '본문'
    );
    // block 이 함께 붙으면 display 를 덮어 한 줄 자르기가 사라진다.
    const body = within(card).getByTestId('office-notice-body');
    expect(body.classList.contains('line-clamp-1')).toBe(true);
    expect(body.classList.contains('block')).toBe(false);
    expect(within(card).queryByText('버퍼 쿠폰 쓰는 법')).toBeNull();
    const link = within(card).getByRole('link');
    expect(link.getAttribute('href')).toBe('/study-rooms/7/notice');
  });

  it('공지가 0건이거나 읽는 중이어도 오른쪽 칸과 두 카드 자리를 유지한다', () => {
    mocks.studentList.mockReturnValue(homework(0));
    mocks.notices.mockReturnValue(noticesOf([]));
    const first = renderFrame('student');
    expect(screen.getByTestId('office-aside')).toBeTruthy();
    expect(screen.getByTestId('upcoming-homework-empty')).toHaveTextContent(
      '이번 주 과제가 없어요'
    );
    // 시안 v3.1.13 day.room~e-E-ROOM-3: 제목 한 줄, 안내 한 줄.
    expect(screen.getByTestId('office-notice-empty').textContent).toBe(
      '아직 공지가 없어요선생님이 올리면 알림으로 알려 드려요.'
    );
    first.unmount();
    mocks.notices.mockReturnValue({
      data: undefined,
      isError: false,
      isPending: true,
      refetch: vi.fn(),
    });
    renderFrame('student');
    const aside = screen.getByTestId('office-aside');
    expect(within(aside).getByTestId('office-notice-card')).toHaveAttribute(
      'aria-busy',
      'true'
    );
    expect(within(aside).getByText('불러오는 중이에요')).toBeTruthy();
  });

  it('공지 요청 실패면 공지 카드 안에서만 다시 불러온다', () => {
    const refetch = vi.fn();
    mocks.notices.mockReturnValue({
      data: undefined,
      isError: true,
      isPending: false,
      refetch,
    });
    renderFrame('student');
    fireEvent.click(screen.getByRole('button', { name: '공지 다시 불러오기' }));
    expect(refetch).toHaveBeenCalledTimes(1);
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

  it('백엔드 B-2 roomKind 로 종류 라벨을, 녹화 강의 수·기간으로 머리 한 줄을 그린다', () => {
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 38 },
      noteCount: 312,
      lectureCount: 3,
      roomKind: 'PROGRAM_58',
      periodStart: '2026-10-30',
      periodEnd: '2026-12-25',
      recordedLectureCount: 24,
      pendingQuestionCount: 3,
    };
    renderFrame('teacher');
    expect(screen.getByText('교무실 · 58일 프로그램')).toBeTruthy();
    // 선생님 머리는 시안 t-room .room-hero 대로 '선생님 · 학생 N명' 한 줄만. 녹화 강의·기간·노트 수 두 줄은 두지 않는다.
    expect(screen.getByText('김지훈 선생님 · 학생 38명')).toBeTruthy();
    expect(screen.queryByTestId('office-meta-line')).toBeNull();
    expect(screen.queryByText(/노트 312/)).toBeNull();
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 12,
    };
  });

  it('B-4 질문 미응답 개수가 질문 탭 옆 배지로 보인다(0이면 없다)', () => {
    mocks.summary.data = {
      roomName: '방',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 1,
      pendingQuestionCount: 3,
    };
    const first = renderFrame('teacher');
    const tab = screen.getByRole('tab', { name: /질문/ });
    expect(tab.textContent).toContain('3');
    first.unmount();
    mocks.summary.data = {
      roomName: '방',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 1,
      pendingQuestionCount: 0,
    };
    renderFrame('teacher');
    expect(screen.getByRole('tab', { name: /질문/ }).textContent).toBe('질문');
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 12,
    };
  });

  it('B-1 선생님 구성원 줄에 학생별 "N일차 냄/오늘 냄/오늘 안 냄" 이 보이고, 값이 없으면 줄이 없다', () => {
    const res = membersOf(['민서', '지우', '서준']);
    const infos = res.data.data.members as Array<{
      studentInfo: Record<string, unknown>;
    }>;
    const set = (i: number, v: Record<string, unknown>) =>
      Object.assign(infos[i]?.studentInfo ?? {}, v);
    set(0, { submittedToday: true, programDayNo: 22 });
    set(1, { submittedToday: true });
    set(2, { submittedToday: false });
    mocks.members.mockReturnValue(res);
    const first = renderFrame('teacher');
    const labels = screen
      .getAllByTestId('member-strip-status')
      .map((e) => e.textContent);
    expect(labels).toEqual(['22일차 냄', '오늘 냄', '오늘 안 냄 · 알림']);
    const links = screen.getAllByTestId('member-strip-student-link');
    expect(links[0]?.getAttribute('href')).toMatch(
      /^\/dashboard\/teacher\/students\/\d+$/
    );
    first.unmount();
    mocks.members.mockReturnValue(membersOf(['민서']));
    renderFrame('student');
    expect(screen.queryByTestId('member-strip-status')).toBeNull();
  });

  it('대조표 E-3·#5: 탭 줄 옆 "방 메뉴" 버튼은 없고, 서랍은 구성원 줄 머리의 "방 관리" 로 연다', () => {
    renderFrame('teacher');
    expect(screen.queryByRole('button', { name: '방 메뉴' })).toBeNull();
    const strip = screen.getByTestId('office-member-strip');
    expect(within(strip).getByRole('button', { name: '방 관리' })).toBeTruthy();
  });

  it('대조표 #61(LS1): 1:1 수업 화면(lesson)에서는 탭 넷이 없다', () => {
    renderFrame('student', 'lesson');
    expect(screen.queryByRole('tablist', { name: '교무실 탭' })).toBeNull();
    expect(screen.getByTestId('office-main')).toBeTruthy();
  });

  it('대조표 #67·#68(RM2·RM3): 선생님에게만 강의 탭 올리기 둘, 과제 탭 내기 둘이 보이고 학생은 못 본다', () => {
    const { unmount } = renderFrame('teacher', 'note');
    const links = screen
      .getByTestId('teacher-create-actions')
      .querySelectorAll('a');
    expect(Array.from(links).map((a) => a.textContent)).toEqual([
      '강의 영상 올리기',
      '자료 올리기',
    ]);
    expect(links[0]?.getAttribute('href')).toBe(
      '/study-rooms/7/note/new?type=VIDEO'
    );
    unmount();
    renderFrame('teacher', 'homework');
    expect(
      screen
        .getByRole('link', { name: '문제 내기 · N회독 필수로' })
        .getAttribute('href')
    ).toBe('/study-rooms/7/homework/new?kind=PROBLEM_REVIEW');
    expect(
      screen.getByRole('link', { name: '개념노트 과제 내기 · 내 노트로' })
    ).toBeTruthy();
    cleanup();
    renderFrame('student', 'homework');
    expect(screen.queryByTestId('teacher-create-actions')).toBeNull();
  });

  it('AC-89c 선생님 첫 화면에 오늘 제출·2일 이상 밀림·답 기다리는 질문·오늘 미제출이 있고, 값이 없는 칸은 안 그린다', () => {
    mocks.summary.data = {
      roomName: '공통수학1 · 58일 3기',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 38 },
      noteCount: 12,
      pendingQuestionCount: 3,
      submittedTodayCount: 22,
      behindTwoDaysCount: 4,
      unsubmittedTodayCount: 16,
    };
    renderFrame('teacher', 'note');
    expect(screen.getByTestId('office-stat-submitted')).toHaveTextContent(
      '오늘 제출 22명'
    );
    expect(screen.getByTestId('office-stat-behind')).toHaveTextContent(
      '2일 이상 밀림 4명'
    );
    expect(screen.getByTestId('office-stat-qna')).toHaveTextContent(
      '답 기다리는 질문 3'
    );
    expect(screen.getByTestId('office-stat-unsubmitted')).toHaveTextContent(
      '오늘 미제출 16명'
    );
    cleanup();
    mocks.summary.data = {
      roomName: '공통수학1',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 0 },
      noteCount: 0,
    };
    renderFrame('teacher', 'note');
    expect(screen.queryByTestId('office-stat-submitted')).toBeNull();
    expect(screen.queryByTestId('office-stat-behind')).toBeNull();
    expect(screen.queryByTestId('office-stat-unsubmitted')).toBeNull();
  });

  it('T-TROOM-OPS-6 강의 운영 카드는 고른 강좌의 가장 최근 강의를, 강의 수는 녹화 강의 수를 보인다', () => {
    mocks.summary.data = {
      roomName: '방',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 1,
      lectureCount: 49, // 수업노트 수. 강의 수로 쓰면 안 된다.
      recordedLectureCount: 3,
    };
    const lecture = (lessonId: number, courseId: number, orderNo: number) => ({
      lessonId,
      courseId,
      orderNo,
      title: `강의 ${lessonId}`,
      courseTitle: `과목 ${courseId}`,
      durationSec: null,
      thumbnailUrl: null,
      progressStatus: 'NOT_STARTED',
      materialUrl: null,
    });
    // 서버 순서(강좌·순번)의 마지막 줄(5)은 최근 강의가 아니다.
    mocks.lectures.mockReturnValue([
      lecture(12, 1, 1),
      lecture(30, 2, 1),
      lecture(5, 2, 2),
    ]);
    mocks.course = '1';
    const first = renderFrame('teacher', 'note');
    expect(screen.getByTestId('ops-latest-lecture')).toHaveTextContent('12');
    expect(screen.getByText('강의 3개')).toBeTruthy();
    expect(screen.queryByText('강의 49개')).toBeNull();
    first.unmount();
    mocks.course = null;
    renderFrame('teacher', 'note');
    expect(screen.getByTestId('ops-latest-lecture')).toHaveTextContent('30');
    mocks.lectures.mockReset();
  });

  it('T-TROOM-OPS-7 오늘 제출·미제출 칩은 초점을 받는 구성원 칸으로 간다', () => {
    mocks.summary.data = {
      roomName: '방',
      teacherName: '김지훈',
      memberCounts: { teacher: 1, student: 3 },
      noteCount: 1,
      submittedTodayCount: 1,
      unsubmittedTodayCount: 2,
    };
    renderFrame('teacher', 'note');
    const strip = screen.getByTestId('office-member-strip');
    expect(strip).toHaveAttribute('tabindex', '-1');
    for (const id of ['office-stat-submitted', 'office-stat-unsubmitted']) {
      const chip = screen.getByTestId(id);
      expect(chip).toHaveAttribute('href', `#${strip.id}`);
      expect(chip.getAttribute('aria-label')).toContain('구성원 칸으로 이동');
    }
    strip.focus(); // tabindex 가 없으면 초점이 가지 않는다.
    expect(document.activeElement).toBe(strip);
  });

  it('T-TROOM-NOTICE-1 공지 본문이 비면 본문 줄을 그리지 않는다', () => {
    mocks.notices.mockReturnValue(
      noticesOf([{ ...notice(1, '제목만 있는 공지'), body: '  ' }])
    );
    renderFrame('teacher', 'note');
    expect(screen.getByText('제목만 있는 공지')).toBeTruthy();
    expect(screen.queryByTestId('office-notice-body')).toBeNull();
  });

  it('T-TROOM-MEMBER-1 미제출 학생을 먼저 두고 나머지 순서는 그대로, 자르기는 정렬 뒤에', () => {
    const list = [true, false, null, true, false].map((submittedToday, id) => ({
      id,
      role: 'ROLE_STUDENT',
      isTerminated: false,
      submittedToday,
    })) as unknown as Parameters<typeof pickStripStudents>[0];
    const ids = (limit: number, first?: boolean) =>
      pickStripStudents(list, limit, first).map((m) => m.id);
    expect(ids(12)).toEqual([0, 1, 2, 3, 4]);
    expect(ids(12, true)).toEqual([1, 4, 0, 2, 3]);
    expect(ids(2, true)).toEqual([1, 4]);
  });
});
