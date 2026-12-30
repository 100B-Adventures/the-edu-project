import { type ReactElement } from 'react';

import { CommunityCommentContainer } from '@/features/community-comment/components/community-comment-container';
import AdminColumnDetailView from '@/features/community/column/components/admin-column-detail-view';
import AdminColumnPendingList from '@/features/community/column/components/admin-column-pending-list';
import AdminColumnTable from '@/features/community/column/components/admin-column-table';
import { ConsultReactions } from '@/features/consult/components/consult-reactions';
import { NotificationPopover } from '@/features/notifications/components/notification-popover';
import { WeekSchedule } from '@/features/schedule/components/week-schedule';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());
const server = vi.hoisted(() => ({
  notifications: vi.fn(),
  comments: vi.fn(),
  blocks: vi.fn(),
  notes: vi.fn(),
}));
const removedNotes = vi.hoisted(() => new Set<number>());
const toastError = vi.hoisted(() => vi.fn());
vi.mock('react-toastify', () => ({
  toast: { error: toastError, success: vi.fn() },
}));

function useSend() {
  return useMutation({ mutationFn: (v: unknown) => send(v) });
}
function idle() {
  return { mutate: vi.fn(), isPending: false };
}
function settled<T>(data: T) {
  return { data, isPending: false, isLoading: false, isError: false };
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

// 알림·상담 댓글은 실제 훅을 쓰고 저장소만 바꾼다. 다시 받는 동안의 잠금까지 본다.
vi.mock('@/entities/notification', async (original) => ({
  ...(await original<object>()),
  repository: {
    notification: {
      getList: () => server.notifications(),
      getUnread: async () => [],
      markAsRead: vi.fn(),
      delete: (ids: number[]) => send(ids[0]),
    },
  },
}));
vi.mock('@/features/notifications/components/notification-icon', () => ({
  default: () => null,
}));
vi.mock('@/shared/lib/analytics', () => ({ trackGnbAlarmClick: vi.fn() }));
vi.mock('@/store', () => ({
  useMemberStore: (
    selector: (state: { member: { role: string } }) => unknown
  ) => selector({ member: { role: 'ROLE_TEACHER' } }),
}));
vi.mock('@/providers/session/session-context', () => ({
  useSession: () => ({ status: 'authenticated', member: null, error: null }),
}));
vi.mock('@/entities/consultation-lead', async (original) => ({
  ...(await original<object>()),
  repository: {
    getReactions: async () => ({
      likeCount: 0,
      commentCount: 2,
      likedByMe: false,
      loggedIn: true,
    }),
    getComments: () => server.comments(),
    deleteComment: (_: number, commentId: number) => send(commentId),
  },
}));

// 주간 일정도 실제 훅을 쓰고 API 만 바꾼다.
vi.mock('@/features/schedule/api/schedule-api', async (original) => ({
  ...(await original<object>()),
  scheduleApi: {
    getSchedule: () => server.blocks(),
    deleteBlock: (id: number) => send(id),
  },
}));
vi.mock(
  '@/features/community-comment/api/community-comment.repository',
  () => ({
    communityCommentRepository: {
      // 실제 서버처럼 지운 댓글은 다음 조회에서 '삭제된 댓글'로 온다.
      list: async () => {
        const thread = await server.notes();
        return {
          ...thread,
          comments: thread.comments.map((comment: { id: number }) =>
            removedNotes.has(comment.id)
              ? {
                  ...comment,
                  content: '삭제된 댓글입니다',
                  deleted: true,
                  canDelete: false,
                }
              : comment
          ),
        };
      },
      remove: async (_: number, commentId: number) => {
        await send(commentId);
        removedNotes.add(commentId);
      },
    },
  })
);

const column = vi.hoisted(() => ({
  id: 6,
  title: '칼럼',
  status: 'APPROVED',
  regDate: '2026-12-01T00:00:00',
  content: '',
  resolvedContent: { content: '' },
  tags: [],
  viewCount: 0,
  likeCount: 0,
}));
vi.mock('@/features/community/column/hooks/use-admin-column', () => {
  const list = settled({ content: [column], totalPages: 1 });
  const detail = settled(column);
  return {
    useAdminApprovedColumnList: () => list,
    useAdminPendingColumnList: () => list,
    useAdminColumnDetail: () => detail,
    useApproveColumn: idle,
  };
});
vi.mock('@/features/community/column/hooks/use-column-form', () => ({
  useDeleteColumn: () => useSend(),
}));
vi.mock('@/shared/components/editor', () => ({
  TextViewer: () => null,
  parseEditorContent: () => ({ type: 'doc' }),
}));

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const week = (...ids: number[]) => ({
  blocks: ids.map((id) => ({
    id,
    date: today(),
    startMin: 21 * 60,
    endMin: 22 * 60,
    track: 'SELF',
    title: `블록 ${id}`,
    plannedMinutes: 60,
    actualMinutes: 0,
    todoId: null,
    treeNodeId: null,
    kind: null,
  })),
  defaultScope: { kind: 'WEEK', until: '2026-11-29' },
});

/** 요청을 항목마다 잡아 두고 시험에서 끝낸다. */
let pending = new Map<
  unknown,
  { done: () => void; fail: (error: Error) => void }
>();

beforeEach(() => {
  pending = new Map();
  send.mockReset();
  send.mockImplementation(
    (id: unknown) =>
      new Promise<void>((done, fail) => {
        pending.set(id, { done, fail });
      })
  );
  server.blocks.mockReset();
  server.blocks.mockResolvedValue(week(1, 2));
  server.notes.mockReset();
  removedNotes.clear();
  server.notes.mockResolvedValue({
    publicNoteId: 91,
    commentsEnabled: true,
    canManageComments: false,
    canWrite: true,
    comments: [1, 2].map((id) => ({
      id,
      publicNoteId: 91,
      parentCommentId: null,
      authorNickname: '학생',
      authorRole: 'STUDENT',
      content: `댓글 ${id}`,
      createdAt: '2026-11-29T10:00:00+09:00',
      updatedAt: null,
      deleted: false,
      canEdit: false,
      canDelete: true,
      canHide: false,
      hiddenByOwner: null,
      mine: true,
      safetyTarget: null,
    })),
  });
  server.notifications.mockReset();
  server.notifications.mockResolvedValue(
    [1, 2].map((id) => ({
      id,
      message: `알림 ${id}`,
      category: 'QNA',
      categoryKorean: '질문',
      targetMetadata: {},
      targetUrl: '',
      relativeTime: '방금 전',
      isRead: true,
    }))
  );
  server.comments.mockReset();
  server.comments.mockResolvedValue(
    [1, 2].map((commentId) => ({
      commentId,
      authorLabel: '학생',
      staff: false,
      content: `댓글 ${commentId}`,
      createdAt: '2026-12-05T10:20:00',
      mine: true,
      canDelete: true,
      hidden: false,
      canHide: false,
    }))
  );
});

type User = ReturnType<typeof userEvent.setup>;

function setup(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return userEvent.setup();
}

type List = {
  name: string;
  screen: ReactElement;
  /** n 번째(0부터) 항목의 삭제 단추. */
  button: (user: User, n: number) => Promise<HTMLElement>;
  /** 삭제 뒤 목록을 다시 받는 곳만. 커뮤니티 댓글은 응답을 캐시에 바로 반영한다. */
  reload?: typeof server.comments;
  /** 첫 항목이 화면에 남아 있는지 */
  first?: () => HTMLElement | null;
  /** 삭제 실패 안내. 커뮤니티 댓글은 화면 안 문구를 쓴다. */
  failed?: string;
};

const nth = async (name: string, n: number) =>
  (await screen.findAllByRole('button', { name }))[n]!;

const lists: List[] = [
  {
    name: '알림 하나 삭제',
    screen: <NotificationPopover />,
    button: async (user, n) => {
      if (!screen.queryAllByRole('button', { name: '알림 삭제' }).length) {
        await user.click(screen.getByRole('button', { name: '알림 확인' }));
      }
      return nth('알림 삭제', n);
    },
    reload: server.notifications,
    first: () => screen.queryByText('알림 1'),
    failed: '알림을 삭제하지 못했어요. 잠시 뒤 다시 해 주세요.',
  },
  {
    name: '상담 사례 댓글 지우기',
    screen: <ConsultReactions caseId={501} />,
    button: (_, n) => nth('내 댓글 지우기', n),
    reload: server.comments,
    first: () => screen.queryByText('댓글 1'),
    failed: '댓글을 지우지 못했어요. 잠시 뒤 다시 해 주세요.',
  },
  {
    // 상세에는 누른 블록만 나오므로 블록을 바꿔 가며 누른다.
    name: '주간 일정 삭제',
    screen: <WeekSchedule />,
    button: async (user, n) => {
      await user.click(await screen.findByTestId(`week-block-${n + 1}`));
      return screen.getByRole('button', { name: `블록 ${n + 1} 삭제` });
    },
    reload: server.blocks,
    first: () => screen.queryByTestId('week-block-1'),
    failed: '일정을 삭제하지 못했어요. 잠시 뒤 다시 해 주세요.',
  },
  {
    name: '커뮤니티 댓글 삭제',
    screen: <CommunityCommentContainer publicNoteId={91} />,
    button: async (_, n) =>
      (await screen.findAllByRole('button', { name: /삭제( 중)?$/ }))[n]!,
  },
];

describe.each(lists)('$name', ({ screen: ui, button }) => {
  it('두 번 눌러도 요청은 한 번이다', async () => {
    const user = setup(ui);
    const first = await button(user, 0);

    await user.dblClick(first);

    expect(send).toHaveBeenCalledTimes(1);
    expect(first).toBeDisabled();
  });

  it('실패하면 다시 누를 수 있다', async () => {
    const user = setup(ui);
    await user.click(await button(user, 0));

    pending.get(1)!.fail(new Error('실패'));
    const again = await button(user, 0);
    await waitFor(() => expect(again).toBeEnabled());
    await user.click(again);

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('A 를 지우는 중에 B 를 누르면 B 요청도 나가고 A 는 잠긴 채다', async () => {
    const user = setup(ui);
    await user.click(await button(user, 0));

    const second = await button(user, 1);
    expect(second).toBeEnabled();
    await user.click(second);
    const first = await button(user, 0);
    expect(first).toBeDisabled();
    await user.click(first);
    expect(send.mock.calls.map(([id]) => id)).toEqual([1, 2]);

    // B 만 실패하면 B 만 풀린다.
    pending.get(2)!.fail(new Error('실패'));
    const failed = await button(user, 1);
    await waitFor(() => expect(failed).toBeEnabled());
    expect(await button(user, 0)).toBeDisabled();
  });
});

describe.each(lists.filter((list) => list.reload))(
  '$name 뒤 다시 받기',
  ({ screen: ui, button, reload, first, failed }) => {
    it('실패하면 안내를 띄운다', async () => {
      toastError.mockReset();
      const user = setup(ui);
      await user.click(await button(user, 0));

      pending.get(1)!.fail(new Error('실패'));

      await waitFor(() => expect(toastError).toHaveBeenCalledWith(failed));
    });

    it('다시 받기가 늦거나 B 삭제에 끊겨도 지운 A 는 남지 않는다', async () => {
      const user = setup(ui);
      await user.click(await button(user, 0));
      await user.click(await button(user, 1));
      reload!.mockReturnValue(new Promise(() => {}));
      const before = reload!.mock.calls.length;

      pending.get(1)!.done();
      await waitFor(() =>
        expect(reload!.mock.calls.length).toBeGreaterThan(before)
      );
      await waitFor(() => expect(first!()).toBeNull());
      const mid = reload!.mock.calls.length;
      pending.get(2)!.done();
      await waitFor(() =>
        expect(reload!.mock.calls.length).toBeGreaterThan(mid)
      );

      expect(first!()).toBeNull();
      expect(send).toHaveBeenCalledTimes(2);
    });
  }
);

describe('주간 일정 삭제가 끝난 뒤 상세', () => {
  it('지운 블록만 빠지고 다른 블록의 상세는 남는다', async () => {
    server.blocks.mockResolvedValue(week(1, 2, 3, 4));
    const user = setup(<WeekSchedule />);
    await user.click(
      await screen.findByRole('button', { name: '겹친 일정 4개 보기' })
    );
    await user.click(screen.getByRole('button', { name: '블록 1 삭제' }));
    server.blocks.mockResolvedValue(week(2, 3, 4));

    pending.get(1)!.done();

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: '블록 1 삭제' })).toBeNull()
    );
    [2, 3, 4].forEach((id) =>
      expect(
        screen.getByRole('button', { name: `블록 ${id} 삭제` })
      ).toBeEnabled()
    );
  });

  it('지우는 동안 연 다른 블록의 상세는 삭제가 끝나도 남는다', async () => {
    const user = setup(<WeekSchedule />);
    await user.click(await screen.findByTestId('week-block-1'));
    await user.click(screen.getByRole('button', { name: '블록 1 삭제' }));
    await user.click(screen.getByTestId('week-block-2'));
    server.blocks.mockResolvedValue(week(2));

    pending.get(1)!.done();

    await waitFor(() =>
      expect(screen.queryByTestId('week-block-1')).toBeNull()
    );
    expect(screen.getByRole('button', { name: '블록 2 삭제' })).toBeEnabled();
  });
});

const admin = [
  { name: '관리자 칼럼 목록', screen: <AdminColumnTable /> },
  { name: '관리자 칼럼 대기', screen: <AdminColumnPendingList /> },
  {
    name: '관리자 칼럼 상세',
    screen: (
      <AdminColumnDetailView
        id={6}
        isPending={false}
      />
    ),
  },
];

describe.each(admin)('$name 삭제 확인 창', ({ screen: ui }) => {
  const openDialog = async () => {
    const user = setup(ui);
    await user.click(screen.getByRole('button', { name: '삭제' }));
    const confirm = () => screen.getByRole('button', { name: '삭제' });
    return { user, confirm };
  };

  it('두 번 눌러도 요청은 한 번이다', async () => {
    const { user, confirm } = await openDialog();

    await user.dblClick(confirm());

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('실패하면 다시 누를 수 있다', async () => {
    const { user, confirm } = await openDialog();
    await user.click(confirm());

    pending.get(6)!.fail(new Error('실패'));
    await waitFor(() => expect(confirm()).toBeEnabled());
    await user.click(confirm());

    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe('커뮤니티 댓글 삭제 실패 안내', () => {
  const message = '댓글을 삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  const buttons = () => screen.findAllByRole('button', { name: /삭제( 중)?$/ });
  const start = async () => {
    const user = setup(<CommunityCommentContainer publicNoteId={91} />);
    await user.click((await buttons())[0]!);
    return user;
  };

  it('A 가 실패한 뒤 B 를 눌러도 안내가 남는다', async () => {
    const user = await start();
    pending.get(1)!.fail(new Error('실패'));
    await screen.findByText(message);

    await user.click((await buttons())[1]!);

    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('B 를 지우는 중에 A 가 실패해도 안내가 뜨고 B 가 성공해도 남는다', async () => {
    const user = await start();
    await user.click((await buttons())[1]!);

    pending.get(1)!.fail(new Error('실패'));
    await screen.findByText(message);
    pending.get(2)!.done();

    await screen.findByText('삭제된 댓글입니다');
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  it('A 를 다시 눌러 성공하면 안내가 사라진다', async () => {
    const user = await start();
    pending.get(1)!.fail(new Error('실패'));
    await screen.findByText(message);

    await user.click((await buttons())[0]!);
    pending.get(1)!.done();

    await screen.findByText('삭제된 댓글입니다');
    expect(screen.queryByText(message)).toBeNull();
  });
});
