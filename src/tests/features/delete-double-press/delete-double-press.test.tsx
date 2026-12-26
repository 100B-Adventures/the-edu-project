import { type ComponentProps, type ReactElement, useReducer } from 'react';

import { StudyNoteDetailMetaSection as MetaSection } from '@/features/dashboard/studynote/detail/components/meta-section';
import { ConsultationDialogs as ConsultationDialog } from '@/features/member/components/consultation-dialog';
import MembersDropdown from '@/features/member/components/members-dropdown';
import MyColumnItem from '@/features/mypage/column/components/my-column-item';
import { CareerDropdown } from '@/features/mypage/profile/components/career-dropdown';
import QnADropdown from '@/features/qna/components/detail/qna-dropdown';
import QuestionAnswer from '@/features/qna/components/sidebar/question-answer';
import QuestionContent from '@/features/qna/components/sidebar/question-content';
import { StudyNotesDialog } from '@/features/study-notes/components/dialog';
import { StudyroomSidebar as StudyRoomSidebar } from '@/features/study-rooms/components/sidebar';
import { StudyRoomClassLinks as StudyroomClassLinks } from '@/features/study-rooms/components/sidebar/class-links';
import { dialogReducer } from '@/shared/components/dialog';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ role: 'ROLE_TEACHER' }));

// 삭제 훅은 실제 useMutation 으로 감싸 진행 중·실패 상태가 앱과 같게 움직이게 한다.
function useSend() {
  return useMutation({ mutationFn: (v: unknown) => send(v) });
}
function idle() {
  return { mutate: vi.fn(), isPending: false };
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/study-rooms/1',
  useSelectedLayoutSegment: () => 'note',
  useSelectedLayoutSegments: () => ['note'],
  useParams: () => ({ id: '1' }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/shared/hooks/use-role', () => ({
  useRole: () => ({ role: auth.role, isLoading: false }),
}));
vi.mock('@/shared/hooks', async (original) => ({
  ...(await original<object>()),
  useRole: () => ({ role: auth.role, isLoading: false }),
}));
vi.mock('@/assets/icons/ellipsis-vertical.svg', () => ({
  default: () => null,
}));
vi.mock('@/shared/components/editor', () => ({
  TextEditor: () => null,
  TextViewer: () => null,
  parseEditorContent: () => ({ type: 'doc' }),
  prepareContentForSave: () => ({ contentString: '', mediaIds: [] }),
  mergeResolvedContentWithMediaIds: () => ({ type: 'doc' }),
  initialTextEditorValue: { type: 'doc' },
}));

vi.mock('@/features/study-rooms/hooks', () => ({
  useStudentStudyRoomDetailQuery: () => ({ data: undefined }),
  useTeacherStudyRoomDetailQuery: () => ({
    data: { id: 1, name: '수학방', studentNames: [] },
  }),
  useClassLinkListQuery: () => ({
    data: [{ id: 5, name: '줌', url: 'https://example.com' }],
  }),
  useCreateClassLink: idle,
  useEditClassLink: idle,
  useDeleteClassLink: () => useSend(),
  useRemoveMember: () => useSend(),
  useResumeMember: idle,
  useTerminateMember: idle,
}));
vi.mock('@/features/study-rooms/components/sidebar/services/query', () => ({
  useDeleteStudyRoom: () => useSend(),
  useUpdateStudyRoomTitle: idle,
}));
vi.mock('@/features/study-rooms/hooks/use-update-enrollment-status', () => ({
  useUpdateEnrollmentStatus: idle,
}));
vi.mock('@/features/study-rooms/hooks/use-update-thumbnail', () => ({
  useUpdateThumbnail: idle,
}));
vi.mock('@/features/study-rooms/hooks/use-invitation-query', () => ({
  useInvitationQuery: () => ({ data: undefined, refetch: vi.fn() }),
}));
vi.mock('@/features/study-rooms/hooks/use-toggle-invitation', () => ({
  useToggleInvitation: idle,
}));
vi.mock('@/features/study-rooms/components/sidebar/status', () => ({
  StudyStats: () => null,
  StudyIntro: () => null,
  StudyInfo: () => null,
}));
vi.mock('@/features/qna/services/query', () => ({
  useDeleteQnAContextMutation: () => useSend(),
  useDeleteQnAMessageMutation: () => useSend(),
  useUpdateQnAContextMutation: idle,
  useUpdateQnAMessageMutation: idle,
  useUpdateQnAStatus: idle,
}));
vi.mock('@/features/community/column/hooks/use-column-form', () => ({
  useDeleteColumn: () => useSend(),
}));
vi.mock('@/features/mypage/profile/hooks/teacher/use-careers', () => ({
  useDeleteTeacherCareer: () => useSend(),
}));
vi.mock('@/features/mypage/profile/components/career-dialog', () => ({
  default: () => null,
  CareerDialog: () => null,
}));
vi.mock('@/features/member/hooks/use-consultation', () => {
  // 화면이 목록을 effect 로 옮겨 담으므로 같은 객체를 돌려준다.
  const list = { data: { list: [], totalPages: 1 }, isPending: false };
  const detail = {
    data: { id: 3, content: '', regDate: '2026-12-01' },
    isPending: false,
  };
  return {
    useConsultationList: () => list,
    useConsultationDetail: () => detail,
    useCreateConsultation: idle,
    useUpdateConsultation: idle,
    useDeleteConsultation: () => useSend(),
  };
});
vi.mock('@/features/member/components/consultation-dialog/list', () => ({
  ConsultationListContent: ({
    onSelectItem,
  }: {
    onSelectItem: (id: string) => void;
  }) => <button onClick={() => onSelectItem('3')}>일지 열기</button>,
}));
vi.mock('@/features/study-notes/hooks', () => ({
  useRemoveStudyNote: () => useSend(),
  useUpdateStudyNote: idle,
}));
vi.mock('@/features/dashboard/studynote/detail/service/query', () => {
  const data = {
    id: 9,
    title: '노트',
    studyRoomId: 1,
    studyRoomName: '수학방',
    groupId: null,
    visibility: 'PUBLIC',
    studentInfos: [],
    taughtAt: '2026-12-01',
    modDate: '2026-12-01',
    regDate: '2026-12-01',
  };
  const query = () => ({ data, isPending: false, isError: false });
  return {
    useStudyNoteDetailQuery: query,
    useParentStudyNoteDetailQuery: query,
  };
});

const message = {
  id: 2,
  authorType: 'ROLE_STUDENT' as const,
  authorName: '학생',
  content: '',
  regDate: '2026-12-01T00:00:00',
};
const qnaProps = {
  ...message,
  studyRoomId: 1,
  contextId: 4,
  qnaDetail: {
    messages: [message, { ...message, id: 8 }],
  },
};

function NoteDialogHost() {
  const [state, dispatch] = useReducer(dialogReducer, {
    status: 'open',
    scope: 'note',
    kind: 'delete',
  });
  return (
    <StudyNotesDialog
      state={state}
      dispatch={dispatch}
      studyRoomId={1}
      item={{ id: 9, title: '노트' } as never}
      pageable={{ page: 0, size: 20, sortKey: 'LATEST_EDITED' }}
      keyword=""
      onRefresh={vi.fn()}
    />
  );
}

type User = ReturnType<typeof userEvent.setup>;
type Case = {
  name: string;
  role?: 'ROLE_STUDENT';
  screen: ReactElement;
  open: (user: User) => Promise<void>;
  confirm: () => HTMLElement | null;
};

const click = async (user: User, name: string | RegExp, role = 'button') =>
  user.click(await screen.findByRole(role, { name }));
const testIdConfirm = () =>
  screen.queryByTestId('studyroom-delete-confirm-button');
const button = (name: string) => () =>
  screen.queryByRole('button', { name, hidden: false });
const kebab = (user: User, alt: string) => user.click(screen.getByAltText(alt));
const menu = (user: User, name: string) => click(user, name, 'menuitem');

const cases: Case[] = [
  {
    name: '스터디룸 삭제',
    screen: (
      <StudyRoomSidebar
        studyRoomId={1}
        segment="note"
        selectedGroupId="all"
        onSelectGroup={vi.fn()}
      />
    ),
    open: async (user) => {
      await user.click(screen.getByTestId('study-room-kebab-button'));
      await menu(user, '삭제하기');
    },
    confirm: testIdConfirm,
  },
  {
    name: '수업 링크 삭제',
    screen: (
      <StudyroomClassLinks
        studyRoomId={1}
        canManage
      />
    ),
    open: async (user) => {
      await click(user, '더보기');
      await menu(user, '삭제하기');
    },
    confirm: button('확인'),
  },
  {
    name: '질문방 삭제',
    screen: (
      <QnADropdown
        open={4}
        handleOpen={vi.fn()}
        item={{ id: 4, title: '질문' } as never}
        studyRoomId={1}
      />
    ),
    open: async (user) => menu(user, '삭제하기'),
    confirm: testIdConfirm,
  },
  {
    name: '질문 삭제',
    role: 'ROLE_STUDENT',
    screen: (
      <QuestionContent
        {...(qnaProps as unknown as ComponentProps<typeof QuestionContent>)}
      />
    ),
    open: async (user) => {
      await kebab(user, 'study-notes');
      await menu(user, '삭제');
    },
    confirm: testIdConfirm,
  },
  {
    name: '답글 삭제',
    screen: (
      <QuestionAnswer
        {...(qnaProps as unknown as ComponentProps<typeof QuestionAnswer>)}
      />
    ),
    open: async (user) => {
      await kebab(user, 'study-notes');
      await menu(user, '삭제');
    },
    confirm: testIdConfirm,
  },
  {
    name: '내 칼럼 삭제',
    screen: (
      <MyColumnItem
        column={
          {
            id: 6,
            title: '칼럼',
            status: 'PENDING_APPROVAL',
            regDate: '2026-12-01T00:00:00',
          } as never
        }
      />
    ),
    open: async (user) => {
      await kebab(user, '더보기');
      await menu(user, '삭제하기');
    },
    confirm: button('삭제'),
  },
  {
    name: '경력 삭제',
    screen: <CareerDropdown career={{ id: 7 } as never} />,
    open: async (user) => {
      await kebab(user, 'dropdown-icon');
      await menu(user, '삭제하기');
    },
    confirm: button('삭제'),
  },
  {
    name: '기록 일지 삭제',
    screen: (
      <ConsultationDialog
        isOpen
        onClose={vi.fn()}
        studyRoomId={1}
        studentId="2"
        studentName="학생"
        initialView="list"
        isTeacher
      />
    ),
    open: async (user) => {
      if (!screen.queryByRole('button', { name: '삭제' })) {
        await click(user, '일지 열기');
      }
      await click(user, '삭제');
    },
    confirm: button('확인'),
  },
  {
    name: '학생 내보내기',
    screen: (
      <MembersDropdown
        studyRoomId={1}
        memberId="2"
        isTerminated={false}
      />
    ),
    open: async (user) => {
      await kebab(user, '더보기');
      await menu(user, '학생 내보내기');
    },
    confirm: testIdConfirm,
  },
  {
    name: '수업 노트 목록 삭제',
    screen: <NoteDialogHost />,
    open: async () => {},
    confirm: testIdConfirm,
  },
  {
    name: '수업 노트 상세 삭제',
    screen: <MetaSection id="9" />,
    open: async (user) => {
      await user.click(screen.getByTestId('note-menu-button'));
      await user.click(screen.getByTestId('note-delete-menu-item'));
    },
    confirm: testIdConfirm,
  },
];

function setup(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return userEvent.setup();
}

describe.each(cases)('$name 확인 창', ({ screen: ui, role, open, confirm }) => {
  let fail: (error: Error) => void = () => {};

  beforeEach(() => {
    auth.role = role ?? 'ROLE_TEACHER';
    send.mockReset();
    send.mockImplementation(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        })
    );
  });

  it('두 번 눌러도 요청은 한 번이다', async () => {
    const user = setup(ui);
    await open(user);

    await user.dblClick(confirm()!);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('실패하면 다시 누를 수 있다', async () => {
    const user = setup(ui);
    await open(user);
    await user.click(confirm()!);

    fail(new Error('실패'));
    await waitFor(() => {
      const current = confirm();
      expect(current === null || !(current as HTMLButtonElement).disabled).toBe(
        true
      );
    });
    if (!confirm()) await open(user);
    await user.click(confirm()!);

    expect(send).toHaveBeenCalledTimes(2);
  });
});
