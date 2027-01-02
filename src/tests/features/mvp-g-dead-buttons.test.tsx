import { AgendaFlowCard } from '@/features/dashboard/components/student/agenda-flow-card';
import { TodayTodoCard } from '@/features/dashboard/components/student/today-todo-card';
import DashboardTeacher from '@/features/dashboard/components/teacher';
import { LearningInboxCard } from '@/features/dashboard/components/teacher/learning-inbox-card';
import { LearningManagementTab } from '@/features/study-notes/components/learning-management-tab';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  approveTodo: vi.fn(),
  createTodo: vi.fn(),
  saveComment: vi.fn(),
  studentTodos: vi.fn(),
  teacherRooms: vi.fn(),
  teacherInbox: vi.fn(),
  teacherRecommendations: vi.fn(),
  changeRoomStatus: vi.fn(),
  updateTodo: vi.fn(),
  shell: false,
}));

vi.mock('@/shared/lib/mvp-h-slice', async (orig) => ({
  ...(await orig<object>()),
  isMvpHShellEnabled: () => mocks.shell,
}));

vi.mock('@/features/app-shell/hooks/use-shell-queries', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useReceivedMessagesQuery: () => ({ data: [] }),
  useAppPolicyQuery: () => ({ data: { scoreTable: { retrospectExp: 10 } } }),
}));

vi.mock('@/features/app-shell/hooks/use-shell-track', () => ({
  useShellTrackQuery: () => ({ data: { track: 'PAID' } }),
}));

vi.mock('@/features/dashboard/hooks/use-todo-query', () => ({
  useApproveTodoRecommendation: () => ({
    isPending: false,
    mutate: mocks.approveTodo,
  }),
  useCreateTodo: () => ({ isPending: false, mutate: mocks.createTodo }),
  useStudentTodosQuery: mocks.studentTodos,
  useTeacherTodoRecommendationsQuery: mocks.teacherRecommendations,
  useUpdateTodo: () => ({ isPending: false, mutate: mocks.updateTodo }),
}));

vi.mock('@/features/dashboard/hooks/use-wrong-answer-query', () => ({
  useSaveTeacherWrongAnswerComment: () => ({
    isPending: false,
    mutate: mocks.saveComment,
  }),
  useTeacherWrongAnswerInboxQuery: mocks.teacherInbox,
}));

vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: mocks.teacherRooms,
}));

vi.mock('@/features/dashboard/hooks/use-change-study-room-status', () => ({
  useChangeStudyRoomStatus: () => ({
    isError: false,
    isPending: false,
    mutate: mocks.changeRoomStatus,
  }),
}));

/** v22 학습 관리 처리 행 계약. 이 테스트는 진입점 링크만 보므로 처리 행은 비워 둔다. */
vi.mock('@/features/study-notes/hooks/use-learning-management', () => {
  const idleMutation = () => ({ mutate: vi.fn(), isPending: false });
  return {
    useLearningManagementQuery: () => ({
      data: {
        pendingCount: 0,
        noteRows: [],
        todoRows: [],
        feedbackRows: [],
      },
      isPending: false,
      isError: false,
    }),
    useLearningManagementActions: () => ({
      deferTodo: idleMutation(),
      acknowledgeTodo: idleMutation(),
      approveRecommendation: idleMutation(),
      rejectRecommendation: idleMutation(),
      acknowledgeWrongAnswer: idleMutation(),
      acknowledgeAllWrongAnswers: idleMutation(),
      saveComment: idleMutation(),
    }),
  };
});

const EMPTY_TODOS = {
  weekOf: '2026-08-03',
  weekEnd: '2026-08-09',
  totalCount: 0,
  doneCount: 0,
  skippedCount: 0,
  items: [],
};

const WRAPPER_ACTIONS = new Set([
  'Dialog.Close',
  'Dialog.Trigger',
  'Popover.Close',
  'Popover.Trigger',
  'Select.Option',
]);

const listTsxFiles = (directory: string): string[] =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listTsxFiles(fullPath);
    return entry.name.endsWith('.tsx') ? [fullPath] : [];
  });

const hasAttribute = (node: ts.JsxOpeningLikeElement, attributeName: string) =>
  node.attributes.properties.some(
    (attribute) =>
      ts.isJsxAttribute(attribute) && attribute.name.getText() === attributeName
  );

const isSubmitButton = (node: ts.JsxOpeningLikeElement) =>
  node.attributes.properties.some(
    (attribute) =>
      ts.isJsxAttribute(attribute) &&
      attribute.name.getText() === 'type' &&
      attribute.initializer?.getText().includes('submit')
  );

const hasActionWrapper = (node: ts.Node) => {
  let parent = node.parent;
  while (parent) {
    if (ts.isJsxElement(parent)) {
      const tagName = parent.openingElement.tagName.getText();
      if (WRAPPER_ACTIONS.has(tagName)) return true;
    }
    parent = parent.parent;
  }
  return false;
};

describe('MVP-G 죽은 버튼 회귀', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.studentTodos.mockReturnValue({
      data: EMPTY_TODOS,
      isError: false,
      isPending: false,
    });
    mocks.teacherRecommendations.mockReturnValue({
      data: EMPTY_TODOS,
      isPending: false,
    });
    mocks.teacherRooms.mockReturnValue({
      data: [
        {
          id: 41,
          name: '김서준 수업',
          studentName: '김서준',
          state: 'ACTIVE',
          enrollmentStatus: 'OPERATING',
          todoCount: 1,
          todoBreakdown: {
            commentNeeded: 1,
            todoApproval: 0,
            notDoneReason: 0,
            unreadSubmission: 0,
          },
        },
      ],
      isPending: false,
    });
  });

  it('손볼 것이 있는 수업은 내역과 실제 학습 관리 진입점을 함께 보인다', () => {
    render(<DashboardTeacher initialMemberName="한지원" />);

    const roomList = screen.getByTestId('teacher-rooms-list');
    expect(roomList).toBeVisible();
    expect(screen.getByText(/김서준 수업/)).toBeVisible();
    expect(roomList).toHaveTextContent(
      '피드백 달 것 1 · 할 일 승인 0 · 못했어요 사유 0 · 미확인 제출 0'
    );
    expect(screen.getByTestId('teacher-rooms-summary')).toHaveTextContent(
      '오늘 학생 화면에 넣어줄 것 1건이 위 한 수업에 몰려 있습니다.'
    );
    expect(
      screen.getByRole('link', { name: '학습 관리 열기' })
    ).toHaveAttribute('href', '/study-rooms/41/manage');
  });

  it('T-THOME-STUDENT-1 셸에서 학생 현황 카드의 학생 이름은 그 학생 상세로 간다', () => {
    mocks.shell = true;
    mocks.teacherRooms.mockReturnValue({
      data: [
        {
          id: 41,
          name: '김서준 수업',
          studentId: 3007,
          studentName: '김서준',
          state: 'ACTIVE',
          enrollmentStatus: 'OPERATING',
          todoCount: 0,
          todoBreakdown: {
            commentNeeded: 0,
            todoApproval: 0,
            notDoneReason: 0,
            unreadSubmission: 0,
          },
        },
      ],
      isPending: false,
    });
    render(<DashboardTeacher initialMemberName="한지원" />);

    expect(screen.getByTestId('teacher-todo-list')).toBeVisible();
    // 시안에 없어도 학생 검색과 운영 요약은 둔다(PRD AC-80n·D-167). 순위로 읽힐 정렬 칩만 셸에서 뺀다.
    expect(screen.getByRole('button', { name: '목록' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByTestId('teacher-rooms-search')).toBeVisible();
    // 낭독기용 이름은 보이는 글로 시작한다(음성 명령).
    expect(screen.getByTestId('teacher-rooms-search')).toHaveAccessibleName(
      /^학생·수업 검색/
    );
    expect(screen.getByTestId('teacher-rooms-summary')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /손볼 것 많은 순/ })
    ).toBeNull();
    expect(screen.getByRole('link', { name: '김서준' })).toHaveAttribute(
      'href',
      '/dashboard/teacher/students/3007'
    );
    fireEvent.change(screen.getByTestId('teacher-rooms-search'), {
      target: { value: '없는이름' },
    });
    expect(screen.getByTestId('teacher-rooms-search-empty')).toBeVisible();
    mocks.shell = false;
  });

  it('T-THOME-M77 내가 할 일 줄은 방 관리가 아니라 그 학생 상세로 간다(시안 t.thome → t.tstudent)', () => {
    mocks.shell = true;
    mocks.teacherRooms.mockReturnValue({
      data: [
        {
          id: 41,
          name: '김서준 수업',
          studentId: 3007,
          studentName: '김서준',
          state: 'ACTIVE',
          enrollmentStatus: 'OPERATING',
          todoCount: 2,
          todoBreakdown: {
            commentNeeded: 2,
            todoApproval: 0,
            notDoneReason: 0,
            unreadSubmission: 0,
          },
        },
      ],
      isPending: false,
    });
    render(<DashboardTeacher initialMemberName="한지원" />);
    const todo = screen.getByTestId('teacher-todo-list');
    const row = within(todo).getByRole('link', { name: /피드백 남기기/ });
    expect(row).toHaveAttribute('href', '/dashboard/teacher/students/3007');
    mocks.shell = false;
  });

  it('T-THOME-ROW-1 셸에서 학생 줄에 학교·학년·접속·연속일·남은 핀이 나오고, 값이 없으면 학교·접속 글은 감춘다', () => {
    mocks.shell = true;
    const base = {
      state: 'ACTIVE',
      enrollmentStatus: 'OPERATING',
      todoCount: 0,
      todoBreakdown: {
        commentNeeded: 0,
        todoApproval: 0,
        notDoneReason: 0,
        unreadSubmission: 0,
      },
    };
    mocks.teacherRooms.mockReturnValue({
      data: [
        {
          ...base,
          id: 41,
          name: '김서준 수업',
          studentId: 3007,
          studentName: '김서준',
          schoolName: '숙명여고',
          schoolLevel: 'HIGH',
          currentGrade: 2,
          lastActiveAt: new Date(Date.now() - 10 * 60000).toISOString(),
          streakDays: 6,
          pinCount: 2,
          programDayNo: 22,
          submittedToday: false,
        },
        {
          ...base,
          id: 42,
          name: '이지우 수업',
          studentId: 3008,
          studentName: '이지우',
        },
      ],
      isPending: false,
    });
    render(<DashboardTeacher initialMemberName="한지원" />);

    expect(screen.getByTestId('teacher-room-meta-41')).toHaveTextContent(
      /^숙명여고 고2 · 접속 (10|11)분 전$/
    );
    expect(screen.getByTestId('teacher-room-nums-41')).toHaveTextContent('62');
    expect(screen.getByTestId('teacher-room-kind-41')).toHaveTextContent(
      '22일차'
    );
    expect(screen.getByTestId('teacher-room-status-41')).toHaveTextContent(
      '과제 미제출'
    );
    expect(screen.queryByTestId('teacher-room-status-42')).toBeNull();
    expect(screen.queryByTestId('teacher-room-meta-42')).toBeNull();
    expect(screen.getByTestId('teacher-room-nums-42')).toHaveTextContent('00');
    mocks.shell = false;
  });

  it('손볼 것이 없는 수업은 기존 스터디룸 화면으로 들어간다', () => {
    mocks.teacherRooms.mockReturnValue({
      data: [
        {
          id: 41,
          name: '김서준 수업',
          studentName: '김서준',
          state: 'ACTIVE',
          enrollmentStatus: 'OPERATING',
          todoCount: 0,
          todoBreakdown: {
            commentNeeded: 0,
            todoApproval: 0,
            notDoneReason: 0,
            unreadSubmission: 0,
          },
        },
      ],
      isPending: false,
    });

    render(<DashboardTeacher initialMemberName="한지원" />);

    expect(screen.getByTestId('teacher-rooms-summary')).toHaveTextContent(
      '오늘 학생 화면에 넣어줄 것 0건이 위 한 수업에 몰려 있습니다.'
    );
    expect(screen.getByRole('link', { name: '스터디룸 열기' })).toHaveAttribute(
      'href',
      '/study-rooms/41/note'
    );
  });

  it('수업 0 빈 상태는 수업 만들기 하나만 첫 화면에 둔다', () => {
    mocks.teacherRooms.mockReturnValue({ data: [], isPending: false });

    render(<DashboardTeacher initialMemberName="한지원" />);

    expect(screen.getByTestId('teacher-rooms-empty')).toBeVisible();
    expect(
      screen.getByRole('link', { name: '첫 스터디룸 만들기' })
    ).toBeVisible();
    // 수업이 없으면 초대할 곳도 없다. 초대로 보내는 링크를 두지 않는다.
    expect(
      screen.queryByRole('link', { name: '학생 초대 코드 보기' })
    ).toBeNull();
    expect(
      screen.queryByTestId('teacher-learning-inbox-after-rooms')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '수업 만들기' })).toBeNull();
  });

  it('수업 종료 버튼은 수업 이름이 든 확인 창을 거쳐 CLOSED 저장을 호출한다', async () => {
    const user = userEvent.setup();
    render(<DashboardTeacher initialMemberName="한지원" />);

    await user.click(
      screen.getByRole('button', { name: '김서준 스터디룸 더 보기' })
    );
    await user.click(screen.getByRole('button', { name: '이 수업 종료하기' }));

    // 누른 것만으로는 끝내지 않는다.
    expect(mocks.changeRoomStatus).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(mocks.teacherRooms().data[0].name);
    await user.click(screen.getByRole('button', { name: '종료하기' }));

    expect(mocks.changeRoomStatus).toHaveBeenCalledWith(
      { studyRoomId: 41, status: 'CLOSED' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('같은 수업이 카드 두 개여도 누른 카드의 더 보기 메뉴만 열린다', async () => {
    const user = userEvent.setup();
    const room = mocks.teacherRooms().data[0];
    mocks.teacherRooms.mockReturnValue({
      data: [
        { ...room, studentId: 1 },
        { ...room, studentId: 2 },
      ],
      isPending: false,
    });
    render(<DashboardTeacher initialMemberName="한지원" />);
    const [first, second] = screen.getAllByRole('button', {
      name: '김서준 스터디룸 더 보기',
    });

    await user.click(first!);

    expect(
      screen.getAllByRole('button', { name: '이 수업 종료하기' })
    ).toHaveLength(1);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(second).toHaveAttribute('aria-expanded', 'false');
  });

  const twoStudents = (studentNames: [string, string]) => {
    const room = mocks.teacherRooms().data[0];
    return studentNames.map((studentName, order) => ({
      ...room,
      studentName,
      studentId: order + 1,
    }));
  };

  it('메뉴를 연 채 목록 순서가 바뀌어도 같은 학생의 카드에 남는다', async () => {
    const user = userEvent.setup();
    const [kim, lee] = twoStudents(['김서준', '이하윤']);
    mocks.teacherRooms.mockReturnValue({
      data: [kim, lee],
      isPending: false,
    });
    const view = render(<DashboardTeacher initialMemberName="한지원" />);
    await user.click(
      screen.getByRole('button', { name: '김서준 스터디룸 더 보기' })
    );

    mocks.teacherRooms.mockReturnValue({
      data: [lee, kim],
      isPending: false,
    });
    view.rerender(<DashboardTeacher initialMemberName="한지원" />);

    expect(
      screen.getByRole('button', { name: '김서준 스터디룸 더 보기' })
    ).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('button', { name: '이하윤 스터디룸 더 보기' })
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('같은 수업이 카드 두 장이어도 이름 수정 창은 하나만 열린다', async () => {
    const user = userEvent.setup();
    mocks.teacherRooms.mockReturnValue({
      data: twoStudents(['김서준', '이하윤']),
      isPending: false,
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DashboardTeacher initialMemberName="한지원" />
      </QueryClientProvider>
    );
    await user.click(
      screen.getByRole('button', { name: '이하윤 스터디룸 더 보기' })
    );
    await user.click(
      screen.getByRole('button', { name: '스터디룸 이름 수정' })
    );

    expect(screen.getAllByTestId('study-room-rename-dialog')).toHaveLength(1);
  });

  const openMenu = async (
    user: ReturnType<typeof userEvent.setup>,
    name: string
  ) => {
    const trigger = screen.getByRole('button', {
      name: `${name} 스터디룸 더 보기`,
    });
    await user.click(trigger);
    return trigger;
  };
  const renderRooms = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DashboardTeacher initialMemberName="한지원" />
      </QueryClientProvider>
    );

  it('학생이 둘인 수업의 종료 확인 창은 두 명 모두에게 종료된다고 알린다', async () => {
    const user = userEvent.setup();
    mocks.teacherRooms.mockReturnValue({
      data: twoStudents(['김서준', '이하윤']),
      isPending: false,
    });
    renderRooms();
    await openMenu(user, '김서준');
    await user.click(screen.getByRole('button', { name: '이 수업 종료하기' }));

    expect(screen.getByRole('dialog')).toHaveTextContent(
      '이 수업의 학생 2명 모두에게 종료돼요.'
    );
  });

  it('학생이 한 명이면 인원 말을 붙이지 않는다', async () => {
    const user = userEvent.setup();
    renderRooms();
    await openMenu(user, '김서준');
    await user.click(screen.getByRole('button', { name: '이 수업 종료하기' }));

    expect(screen.getByRole('dialog')).not.toHaveTextContent('모두에게');
  });

  it('학생 수는 이름이 아니라 학생 번호로 센다', async () => {
    const user = userEvent.setup();
    mocks.teacherRooms.mockReturnValue({
      data: twoStudents(['김서준', '']),
      isPending: false,
    });
    renderRooms();
    await openMenu(user, '김서준');
    await user.click(screen.getByRole('button', { name: '이 수업 종료하기' }));

    expect(screen.getByRole('dialog')).toHaveTextContent(
      '이 수업의 학생 2명 모두에게 종료돼요.'
    );
  });

  it('종료하기를 누르면 초점이 사라질 카드가 아니라 목록 머리로 간다', async () => {
    const user = userEvent.setup();
    renderRooms();
    await openMenu(user, '김서준');
    await user.click(screen.getByRole('button', { name: '이 수업 종료하기' }));
    await user.click(screen.getByRole('button', { name: '종료하기' }));

    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute('data-room-list-title')
    );
  });

  it.each([
    ['이 수업 종료하기', '{Escape}'],
    ['이 수업 종료하기', '취소'],
    ['스터디룸 이름 수정', '{Escape}'],
    ['스터디룸 이름 수정', '취소'],
  ])(
    '%s 창을 %s 로 닫으면 초점이 더 보기 단추로 돌아간다',
    async (item, how) => {
      const user = userEvent.setup();
      renderRooms();
      const trigger = await openMenu(user, '김서준');
      await user.click(screen.getByRole('button', { name: item }));

      if (how === '취소') {
        await user.click(screen.getByRole('button', { name: '취소' }));
      } else await user.keyboard(how);

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.queryByRole('button', { name: '취소' })).toBeNull();
    }
  );

  it('더 보기 메뉴는 Esc 로 닫히고 초점이 단추로 돌아간다', async () => {
    const user = userEvent.setup();
    renderRooms();
    const trigger = await openMenu(user, '김서준');

    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('button', { name: '이 수업 종료하기' })
    ).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('더 보기 메뉴는 바깥을 누르면 닫힌다', async () => {
    const user = userEvent.setup();
    renderRooms();
    await openMenu(user, '김서준');

    await user.click(document.body);

    expect(
      screen.queryByRole('button', { name: '이 수업 종료하기' })
    ).toBeNull();
  });

  it('머리 글의 수업 수는 학생 카드가 아니라 수업으로 센다', () => {
    mocks.teacherRooms.mockReturnValue({
      data: twoStudents(['김서준', '이하윤']),
      isPending: false,
    });
    renderRooms();

    expect(screen.getByTestId('teacher-rooms-summary')).toHaveTextContent(
      '위 한 수업에'
    );
  });

  it('N2 셸의 더 보기 메뉴에서 연 초대 창을 닫으면 포커스가 메뉴 단추로 돌아간다(키보드)', async () => {
    mocks.shell = true;
    const user = userEvent.setup();
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <DashboardTeacher initialMemberName="한지원" />
      </QueryClientProvider>
    );
    // 더 보기 메뉴는 카드 보기에 있다.
    await user.click(screen.getByRole('button', { name: '카드' }));
    const trigger = screen.getByRole('button', {
      name: '김서준 스터디룸 더 보기',
    });
    trigger.focus();
    await user.keyboard('{Enter}');
    const menu = screen.getByRole('button', {
      name: '스터디룸 이름 수정',
    }).parentElement!;
    within(menu).getByRole('button', { name: '학생 초대' }).focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog', { name: '학생 초대' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('N2 같은 수업의 카드가 두 장이면 연 카드의 메뉴 단추로 돌아간다', async () => {
    mocks.shell = true;
    const room = {
      id: 31,
      name: '합반',
      studentName: '김서준',
      state: 'ACTIVE',
      enrollmentStatus: 'OPERATING',
      todoCount: 0,
      todoBreakdown: {
        commentNeeded: 0,
        todoApproval: 0,
        notDoneReason: 0,
        unreadSubmission: 0,
      },
    };
    mocks.teacherRooms.mockReturnValue({
      data: [room, { ...room, studentName: '박서연' }],
      isPending: false,
    });
    const user = userEvent.setup();
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <DashboardTeacher initialMemberName="한지원" />
      </QueryClientProvider>
    );
    await user.click(screen.getByRole('button', { name: '카드' }));
    const second = screen.getByRole('button', {
      name: '박서연 스터디룸 더 보기',
    });
    second.focus();
    await user.keyboard('{Enter}');
    const card = within(second.closest('article')!);
    card.getByRole('button', { name: '학생 초대' }).focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog', { name: '학생 초대' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(second).toHaveFocus());
  });

  it('종료된 수업은 접힌 목록에서 OPERATING으로 다시 시작한다', async () => {
    const user = userEvent.setup();
    mocks.teacherRooms.mockReturnValue({
      data: [
        {
          id: 41,
          name: '김서준 수업',
          studentName: '김서준',
          state: 'ACTIVE',
          enrollmentStatus: 'CLOSED',
          todoCount: 0,
          todoBreakdown: {
            commentNeeded: 0,
            todoApproval: 0,
            notDoneReason: 0,
            unreadSubmission: 0,
          },
        },
      ],
      isPending: false,
    });

    render(<DashboardTeacher initialMemberName="한지원" />);
    await user.click(screen.getByRole('button', { name: '종료된 것 보기' }));
    await user.click(screen.getByRole('button', { name: '다시 시작' }));

    expect(mocks.changeRoomStatus).toHaveBeenCalledWith(
      { studyRoomId: 41, status: 'OPERATING' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('학습 관리의 7개 진입점을 현재 스터디룸 기준 실라우트에 연결한다', () => {
    render(<LearningManagementTab studyRoomId={41} />);

    expect(screen.getByText('＋ 개념 노트').closest('a')).toHaveAttribute(
      'href',
      '/study-rooms/41/note/new'
    );
    expect(screen.getByText('＋ 할 일').closest('a')).toHaveAttribute(
      'href',
      '/study-rooms/41/member'
    );
    expect(screen.getByText('＋ 피드백').closest('a')).toHaveAttribute(
      'href',
      '/study-rooms/41/member'
    );
    expect(screen.getByRole('link', { name: '시험 열기' })).toHaveAttribute(
      'href',
      '/dashboard/teacher/exams?studyRoomId=41'
    );
  });

  it('학생이 오늘 할 일을 직접 입력해 기존 생성 훅으로 저장한다', async () => {
    const user = userEvent.setup();
    mocks.createTodo.mockImplementation(
      (_input: unknown, options?: { onSuccess?: () => void }) => {
        options?.onSuccess?.();
      }
    );

    render(<TodayTodoCard />);
    await user.click(screen.getByTestId('student-todo-add-toggle'));
    await user.type(screen.getByLabelText('새 할 일'), '수열 오답 3개 풀기');
    await user.click(screen.getByRole('button', { name: '추가하기' }));

    expect(mocks.createTodo).toHaveBeenCalledWith(
      {
        title: '수열 오답 3개 풀기',
        subject: null,
        book: null,
      },
      expect.objectContaining({
        onError: expect.any(Function),
        onSuccess: expect.any(Function),
      })
    );
  });

  it('D034-DASH-03 학생 할 일은 비코어 제품명과 보상 수치를 노출하지 않는다', async () => {
    const user = userEvent.setup();
    mocks.studentTodos.mockReturnValue({
      data: {
        ...EMPTY_TODOS,
        totalCount: 1,
        items: [
          {
            id: 999,
            studentId: 1,
            studentName: '학생',
            title: '수열 복습',
            subject: '수학',
            book: '교재',
            weekOf: '2026-08-03',
            status: 'TODO',
            skipReason: null,
            assignerRole: 'TEACHER',
            assignerId: 2,
            source: 'TEACHER',
            rewardPoints: 777,
            approvalStatus: 'APPROVED',
            notDoneReason: null,
            completedAt: null,
          },
        ],
      },
      isError: false,
      isPending: false,
    });

    render(<TodayTodoCard />);
    await user.click(screen.getByTestId('student-todo-add-toggle'));

    expect(screen.queryByText(/오픈챌린지|응시장|포인트|학습 보상/)).toBeNull();
    expect(screen.getByTestId('student-todos-card')).not.toHaveTextContent(
      '777'
    );
    expect(screen.getAllByText(/추천 문제/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /기출 1세트/ })).toBeNull();
  });

  it('학생 홈에서 주간 회고를 제거하고 돌아보기 실라우트를 유지한다', () => {
    render(<AgendaFlowCard />);

    expect(screen.getByTestId('student-agenda-flow-card')).toHaveTextContent(
      '오늘 할 일'
    );
    expect(screen.queryByText('오늘을 한 줄로 닫기')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('student-retrospect-card')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '돌아보기 ›' })).toHaveAttribute(
      'href',
      '/dashboard/student/look-back'
    );
  });

  it('선생님 자유 코멘트를 기존 오답 코멘트 저장 훅으로 보낸다', async () => {
    const user = userEvent.setup();
    mocks.teacherInbox.mockReturnValue({
      data: {
        recentExamCount: 1,
        recentExam: [
          {
            id: 7,
            studentId: 9,
            title: '수열 12번',
            status: 'ACTIVE',
            reviewCount: 1,
            wrongAgainCount: 0,
            hintFreeSolveCount: 0,
            teacherComment: null,
          },
        ],
        neglectedCount: 0,
        neglected: [],
        stuckAfterGraduationCount: 0,
        stuckAfterGraduation: [],
        neglectedThresholdDays: 3,
      },
      isPending: false,
    });
    mocks.saveComment.mockImplementation(
      (_input: unknown, options?: { onSuccess?: () => void }) => {
        options?.onSuccess?.();
      }
    );

    render(<LearningInboxCard />);
    await user.click(screen.getByRole('button', { name: '직접 쓰기' }));
    await user.type(
      screen.getByLabelText('수열 12번 자유 코멘트'),
      '풀이 첫 줄에서 공식을 다시 확인해보자'
    );
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(mocks.saveComment).toHaveBeenCalledWith(
      { id: 7, comment: '풀이 첫 줄에서 공식을 다시 확인해보자' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('대시보드와 스터디노트에 무동작 일반 버튼과 조건 없는 disabled를 남기지 않는다', () => {
    const sourceRoots = [
      path.join(process.cwd(), 'src/features/dashboard'),
      path.join(process.cwd(), 'src/features/study-notes'),
    ];
    const violations: string[] = [];

    // 시험·스토리 파일의 가짜 부품(mock)은 화면 코드가 아니라 검사 대상에서 뺀다.
    sourceRoots
      .flatMap(listTsxFiles)
      .filter((filePath) => !/\.(test|spec|stories)\.tsx$/.test(filePath))
      .forEach((filePath) => {
        const sourceFile = ts.createSourceFile(
          filePath,
          fs.readFileSync(filePath, 'utf8'),
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TSX
        );

        const visit = (node: ts.Node) => {
          if (
            ts.isJsxOpeningElement(node) ||
            ts.isJsxSelfClosingElement(node)
          ) {
            const tagName = node.tagName.getText(sourceFile);
            const line =
              sourceFile.getLineAndCharacterOfPosition(
                node.getStart(sourceFile)
              ).line + 1;
            const location = `${path.relative(process.cwd(), filePath)}:${line}`;

            if (
              tagName === 'button' &&
              !hasAttribute(node, 'onClick') &&
              !hasAttribute(node, 'href') &&
              !isSubmitButton(node) &&
              !hasActionWrapper(node)
            ) {
              violations.push(`${location} 무동작 button`);
            }

            const unconditionalDisabled = node.attributes.properties.some(
              (attribute) =>
                ts.isJsxAttribute(attribute) &&
                attribute.name.getText(sourceFile) === 'disabled' &&
                !attribute.initializer
            );
            if (unconditionalDisabled) {
              violations.push(`${location} 조건 없는 disabled`);
            }
          }
          ts.forEachChild(node, visit);
        };

        visit(sourceFile);
      });

    expect(violations).toEqual([]);
  });
});
