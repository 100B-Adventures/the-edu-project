import { type ReactElement } from 'react';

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

vi.mock('@/features/schedule/hooks/use-schedule', () => {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const block = (id: number) => ({
    id,
    date,
    startMin: 21 * 60,
    endMin: 22 * 60,
    track: 'SELF',
    title: `블록 ${id}`,
    plannedMinutes: 60,
    actualMinutes: 0,
    todoId: null,
    treeNodeId: null,
    kind: null,
  });
  const query = {
    ...settled({
      blocks: [block(1), block(2)],
      defaultScope: { kind: 'WEEK', until: '2026-11-29' },
    }),
    refetch: vi.fn(),
  };
  return {
    useScheduleQuery: () => query,
    useScheduleMutations: () => ({ create: idle(), remove: useSend() }),
  };
});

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
  reload: typeof server.comments | null;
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
  },
  {
    name: '상담 사례 댓글 지우기',
    screen: <ConsultReactions caseId={501} />,
    button: (_, n) => nth('내 댓글 지우기', n),
    reload: server.comments,
  },
  {
    // 상세에는 누른 블록만 나오므로 블록을 바꿔 가며 누른다.
    name: '주간 일정 삭제',
    screen: <WeekSchedule />,
    button: async (user, n) => {
      await user.click(screen.getByTestId(`week-block-${n + 1}`));
      return screen.getByRole('button', { name: `블록 ${n + 1} 삭제` });
    },
    reload: null,
  },
];

describe.each(lists)('$name', ({ screen: ui, button, reload }) => {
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

  it.runIf(reload)('목록을 다시 받는 동안에도 잠겨 있다', async () => {
    const user = setup(ui);
    await user.click(await button(user, 0));
    reload!.mockReturnValue(new Promise(() => {}));
    const before = reload!.mock.calls.length;

    pending.get(1)!.done();
    await waitFor(() =>
      expect(reload!.mock.calls.length).toBeGreaterThan(before)
    );
    await user.click(await button(user, 0));

    expect(send).toHaveBeenCalledTimes(1);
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
