import type { ReactNode } from 'react';

import { unitNoteKeys } from '@/entities/unit-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDeleteUnitNotePage } from './use-unit-note-query';

vi.mock('@/entities/unit-note', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@/entities/unit-note')>();
  return {
    ...original,
    repository: {
      ...original.repository,
      deletePage: vi.fn().mockResolvedValue(undefined),
    },
  };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

describe('개념노트 쪽 삭제 뒤 목록', () => {
  it('T-ROOM-DEL-2 다시 받기 전에 지운 쪽을 뺀다(다른 삭제가 다시 받기를 끊어도 다시 안 눌린다)', async () => {
    const client = new QueryClient();
    client.setQueryData(unitNoteKeys.detail(12), {
      detail: { pages: [{ pageId: 91 }, { pageId: 92 }] },
    });
    const view = renderHook(() => useDeleteUnitNotePage(12), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await act(async () => {
      await view.result.current.mutateAsync(91);
    });
    expect(client.getQueryData(unitNoteKeys.detail(12))).toEqual({
      detail: { pages: [{ pageId: 92 }] },
    });
  });
});
