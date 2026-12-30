import type { ReactNode } from 'react';

import { useSaveRetrospect } from '@/features/dashboard/hooks/use-retrospect-query';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAllRetrospects } from './use-all-retrospects';

const mocks = vi.hoisted(() => ({ getWeekly: vi.fn() }));

vi.mock('@/entities/retrospect', () => ({
  repository: {
    getWeekly: (weekOf: string) => mocks.getWeekly(weekOf),
    updateToday: async () => ({}),
  },
  retrospectKeys: {
    all: ['retrospect'],
    weekly: (weekOf?: string) => ['retrospect', 'weekly', weekOf],
  },
}));

const current = {
  weekOf: '2026-12-28',
  items: [],
  isPending: false,
  isError: false,
  refetch: vi.fn(),
};

describe('전체 회고 조회의 신선도', () => {
  it('T-PERF-H1 지난 주는 다시 들어와도 안 부르고, 회고를 저장하면 다시 받는다', async () => {
    let content = '처음';
    mocks.getWeekly.mockImplementation(async (weekOf: string) => ({
      retrospects: [{ id: 1, reflectDate: weekOf, content }],
    }));
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const render = () =>
      renderHook(
        () => ({
          all: useAllRetrospects('2026-12-21', current),
          save: useSaveRetrospect(),
        }),
        { wrapper }
      );

    const first = render();
    await waitFor(() => expect(first.result.current.all.items).toHaveLength(1));
    first.unmount();
    const second = render();
    expect(mocks.getWeekly).toHaveBeenCalledTimes(1);

    content = '고친 뒤';
    await act(() =>
      second.result.current.save.mutateAsync({ written: true, input: {} })
    );

    await waitFor(() =>
      expect(second.result.current.all.items[0]?.content).toBe('고친 뒤')
    );
  });
});
