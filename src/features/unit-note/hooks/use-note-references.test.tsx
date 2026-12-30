import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useNoteReferences } from './use-note-collaboration';

const mocks = vi.hoisted(() => ({ references: vi.fn() }));
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    references: mocks.references,
    deleteReference: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('참고자료 빼기 뒤 목록', () => {
  it('T-REF-DEL-3 다시 받기가 실패해도 뺀 항목은 목록에 없다', async () => {
    mocks.references
      .mockResolvedValueOnce([{ id: 7 }, { id: 8 }])
      .mockRejectedValue(new Error('down'));
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const view = renderHook(() => useNoteReferences(5), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(view.result.current.query.data).toHaveLength(2));
    await act(async () => {
      await view.result.current.remove.mutateAsync(7);
    });
    await waitFor(() => expect(mocks.references).toHaveBeenCalledTimes(2));
    expect(view.result.current.query.data).toEqual([{ id: 8 }]);
  });
});
