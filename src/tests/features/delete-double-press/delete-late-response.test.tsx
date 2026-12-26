import { type ReactNode } from 'react';

import {
  useCommunityComments,
  useDeleteCommunityComment,
  useSetCommunityCommentsEnabled,
} from '@/features/community-comment/hooks/use-community-comments';
import {
  useDeleteNotifications,
  useNotifications,
} from '@/features/notifications/hooks/use-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({
  notifications: vi.fn(),
  thread: vi.fn(),
}));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/entities/notification', () => ({
  notificationKeys: {
    all: ['notification'],
    list: () => ['notification', 'list'],
    unread: () => ['notification', 'unread'],
  },
  repository: {
    notification: {
      getList: () => server.notifications(),
      delete: async () => undefined,
    },
  },
}));
vi.mock(
  '@/features/community-comment/api/community-comment.repository',
  () => ({
    communityCommentRepository: {
      list: () => server.thread(),
      remove: async () => undefined,
      setCommentsEnabled: async () => ({ commentsEnabled: true }),
    },
  })
);

const setup = <T,>(hook: () => T) => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(hook, { wrapper });
};
const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
};

describe('삭제와 겹친 조회(실제 QueryClient, #995·#1002 리뷰)', () => {
  it('삭제 전에 나간 알림 조회가 늦게 와도 지운 알림이 되살아나지 않는다', async () => {
    const before = [{ id: 1 }, { id: 2 }];
    const late = deferred<typeof before>();
    server.notifications
      .mockResolvedValueOnce(before)
      .mockReturnValueOnce(late.promise)
      .mockReturnValue(new Promise(() => {}));
    const { result } = setup(() => ({
      list: useNotifications(),
      remove: useDeleteNotifications(),
    }));
    await waitFor(() => expect(result.current.list.data).toHaveLength(2));

    act(() => void result.current.list.refetch());
    act(() => result.current.remove.mutate([1]));
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
    await act(async () => late.resolve(before));

    expect(result.current.list.data).toEqual([{ id: 2 }]);
  });

  it('설정 변경 뒤 다시 읽는 중에 댓글을 지워도 작성 가능 여부를 다시 받아 입력칸이 풀린다', async () => {
    const thread = (canWrite: boolean, comments: object[]) => ({
      publicNoteId: 91,
      commentsEnabled: true,
      canManageComments: true,
      canWrite,
      comments,
    });
    const mine = { id: 21, deleted: false };
    server.thread
      .mockResolvedValueOnce(thread(false, [mine]))
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValue(thread(true, []));
    const { result } = setup(() => ({
      thread: useCommunityComments(91),
      enable: useSetCommunityCommentsEnabled(91),
      remove: useDeleteCommunityComment(91),
    }));
    await waitFor(() => expect(result.current.thread.data).toBeDefined());

    act(() => result.current.enable.mutate(true));
    await waitFor(() => expect(server.thread).toHaveBeenCalledTimes(2));
    await act(() => result.current.remove.mutateAsync(21));

    await waitFor(() =>
      expect(result.current.thread.data?.canWrite).toBe(true)
    );
  });
});
