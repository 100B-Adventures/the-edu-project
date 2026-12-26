import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';

const mocks = vi.hoisted(() => ({
  versions: vi.fn(),
  saveVersion: vi.fn(),
  drafts: new Map<string, string>(),
  write: vi.fn(),
  gate: null as Promise<void> | null,
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: mocks.versions,
    saveVersion: mocks.saveVersion,
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: async (key: string) => mocks.drafts.get(key) ?? null,
  saveNoteDraft: (key: string, value: string) => mocks.write(key, value),
  clearNoteDraft: async (key: string) => {
    mocks.drafts.delete(key);
  },
}));
vi.mock('@/features/unit-note/lib/ink-draft', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@/features/unit-note/lib/ink-draft')>();
  return {
    ...original,
    photosToDraft: async (
      ...args: Parameters<typeof original.photosToDraft>
    ) => {
      await mocks.gate;
      return original.photosToDraft(...args);
    },
    legacyPhotoToObject: async () => ({
      id: 'old',
      mediaId: null,
      x: 0,
      y: 0,
      w: 1,
      ar: 1,
      src: 'data:image/jpeg;base64,AAAA',
      legacy: true,
    }),
  };
});
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe('노트 상세 펜: 늦게 끝난 앞 쪽 초안 쓰기', () => {
  let settle: { done: () => void; fail: (error: Error) => void };
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.drafts.clear();
    mocks.versions.mockResolvedValue([]);
  });

  // 91쪽에서 고치고 92쪽으로 넘어간다. 91쪽 초안 쓰기는 아직 안 끝난 상태다.
  const leaveWithPendingWrite = async () => {
    mocks.write.mockImplementationOnce(
      () =>
        new Promise<void>((done, fail) => {
          settle = { done, fail };
        })
    );
    const view = renderHook(
      ({ pageId }) => useNoteInk(12, pageId, 'UPLOAD', true, true),
      { wrapper, initialProps: { pageId: 91 } }
    );
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    act(() => view.result.current.undo());
    view.rerender({ pageId: 92 });
    await waitFor(() => expect(mocks.write).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    return view;
  };

  it('T-NINK-LATE-1 앞 쪽 쓰기가 늦게 실패해도 지금 쪽은 초안을 남길 수 있는 상태다', async () => {
    const view = await leaveWithPendingWrite();
    await act(async () => settle.fail(new Error('quota')));
    expect(view.result.current.canKeepDraft).toBe(true);
  });

  it('T-NINK-LATE-2 앞 쪽 쓰기가 늦게 성공해도 지금 쪽의 실패 상태를 지우지 않는다', async () => {
    const view = await leaveWithPendingWrite();
    mocks.write.mockRejectedValueOnce(new Error('quota'));
    act(() => view.result.current.undo());
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    await waitFor(() => expect(view.result.current.canKeepDraft).toBe(false));
    await act(async () => settle.done());
    expect(view.result.current.canKeepDraft).toBe(false);
  });

  it('T-NINK-LATE-3 저장해서 초안을 치운 뒤에 늦게 끝난 초안 쓰기는 옛 초안을 되살리지 않는다', async () => {
    mocks.saveVersion.mockResolvedValue({ id: 1, versionNo: 1 });
    const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, false), {
      wrapper,
    });
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    act(() => view.result.current.undo());
    let release = () => {};
    mocks.gate = new Promise<void>((done) => (release = done));
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    await act(async () => view.result.current.save());
    await waitFor(() => expect(view.result.current.dirty).toBe(false));
    await act(async () => release());
    mocks.gate = null;
    expect(mocks.write).not.toHaveBeenCalled();
  });
});
