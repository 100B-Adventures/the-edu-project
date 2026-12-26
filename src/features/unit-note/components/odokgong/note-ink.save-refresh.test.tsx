import type { ReactNode } from 'react';

import { unitNoteKeys } from '@/entities/unit-note';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';

const mocks = vi.hoisted(() => ({
  versions: vi.fn(),
  saveVersion: vi.fn(),
  drafts: new Map<string, string>(),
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
  saveNoteDraft: async (key: string, value: string) => {
    mocks.drafts.set(key, value);
  },
  clearNoteDraft: async (key: string) => {
    mocks.drafts.delete(key);
  },
}));
vi.mock('@/features/unit-note/lib/ink-draft', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/unit-note/lib/ink-draft')
  >()),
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
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

describe('노트 상세 펜: 저장 뒤 원본 그림 감춤', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.drafts.clear();
    mocks.saveVersion.mockResolvedValue({ id: 2, versionNo: 2 });
    mocks.versions.mockResolvedValue([
      {
        id: 1,
        versionNo: 1,
        handwriting: JSON.stringify({ text: '', strokes: [] }),
      },
    ]);
  });
  const open = async (imageReplaced: boolean) => {
    const view = renderHook(
      ({ replaced }) => useNoteInk(12, 91, 'UPLOAD', true, replaced),
      { wrapper, initialProps: { replaced: imageReplaced } }
    );
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    return view;
  };

  it('T-NINK-SAVE-1 저장하면 노트 상세를 다시 받는다', async () => {
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const view = await open(false);
    act(() => view.result.current.undo());
    await act(async () => view.result.current.save());
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: unitNoteKeys.detail(12),
      })
    );
  });

  it('T-NINK-SAVE-2 다시 받은 상세가 감춤을 바꾸면 화면도 바뀐다', async () => {
    const view = await open(true);
    expect(view.result.current.hideImage).toBe(true);
    view.rerender({ replaced: false });
    await waitFor(() => expect(view.result.current.hideImage).toBe(false));
    view.rerender({ replaced: true });
    await waitFor(() => expect(view.result.current.hideImage).toBe(true));
  });
});
