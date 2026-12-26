import { type ReactNode } from 'react';

import { useConsultReactions } from '@/features/consult/hooks/use-consult-reactions';
import { useDeleteNotifications } from '@/features/notifications/hooks/use-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toastError = vi.hoisted(() => vi.fn());
const remove = vi.hoisted(() => vi.fn());
vi.mock('react-toastify', () => ({ toast: { error: toastError } }));
vi.mock('@/entities/notification', () => ({
  notificationKeys: {
    all: ['notification'],
    list: () => ['notification', 'list'],
    unread: () => ['notification', 'unread'],
  },
  repository: { notification: { delete: remove } },
}));
vi.mock('@/entities/consultation-lead', () => ({
  consultationCaseKeys: {
    reactions: (id: number) => ['consult', id, 'reactions'],
    comments: (id: number) => ['consult', id, 'comments'],
  },
  repository: {
    getReactions: async () => null,
    getComments: async () => [],
    deleteComment: remove,
  },
}));

const httpError = (status?: number) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(
    'x',
    'x',
    config,
    {},
    status === undefined
      ? undefined
      : { status, statusText: '', data: {}, headers: {}, config }
  );
};

const setup = <T,>(hook: () => T) => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(hook, { wrapper }) };
};

const cases = [
  ['알림', () => useDeleteNotifications(), [1]],
  ['상담 댓글', () => useConsultReactions(5, true).deleteComment, 1],
] as const;

describe.each(cases)('%s 삭제 후속(#995 리뷰)', (_name, useRemove, input) => {
  beforeEach(() => vi.clearAllMocks());

  const run = async (hook: ReturnType<typeof setup<unknown>>) => {
    const mutation = hook.result.current as {
      mutateAsync: (value: unknown) => Promise<unknown>;
    };
    await act(() => mutation.mutateAsync(input).catch(() => undefined));
  };

  it.each([500, undefined])(
    '공통 안내가 뜨는 실패(상태 %s)에는 알림을 하나 더 띄우지 않는다',
    async (status) => {
      remove.mockRejectedValue(httpError(status));
      await run(setup<unknown>(useRemove));
      expect(toastError).not.toHaveBeenCalled();
    }
  );

  it('공통 안내가 없는 실패(403)는 그대로 알린다', async () => {
    remove.mockRejectedValue(httpError(403));
    await run(setup<unknown>(useRemove));
    expect(toastError).toHaveBeenCalledTimes(1);
  });

  it('성공하면 받아 오던 옛 목록을 먼저 끊고 캐시에서 뺀다', async () => {
    remove.mockResolvedValue(undefined);
    const hook = setup<unknown>(useRemove);
    const order: string[] = [];
    vi.spyOn(hook.client, 'cancelQueries').mockImplementation(async () => {
      order.push('cancel');
    });
    for (const name of ['setQueryData', 'setQueriesData'] as const) {
      vi.spyOn(hook.client, name).mockImplementation((() => {
        order.push('set');
      }) as never);
    }
    await run(hook);
    expect(order[0]).toBe('cancel');
    expect(order).toContain('set');
  });
});
