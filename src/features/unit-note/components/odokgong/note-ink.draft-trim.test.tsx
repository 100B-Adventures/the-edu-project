import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
    src: `data:image/jpeg;base64,${'A'.repeat(3_000_001)}`,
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

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe('노트 상세 펜: 초안에서 잘린 옛 사진', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.drafts.clear();
    mocks.saveVersion.mockResolvedValue({ id: 1, versionNo: 3 });
    mocks.versions.mockImplementation(async (pageId: number) =>
      pageId === 91
        ? [
            {
              id: 1,
              versionNo: 2,
              handwriting: JSON.stringify({
                text: '',
                strokes: [],
                paperPhoto: 'data:image/jpeg;base64,AAAA',
              }),
            },
          ]
        : []
    );
  });
  afterEach(() => mocks.drafts.clear());

  // 옛 사진을 지웠다가 되돌리기로 살린다. 살린 사진은 3MB 를 넘어 초안에 못 담긴다.
  const removeAndUndo = async () => {
    const view = renderHook(
      ({ pageId }) => useNoteInk(12, pageId, 'UPLOAD', true, true),
      { wrapper, initialProps: { pageId: 91 } }
    );
    await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    act(() => view.result.current.photoActions.remove('old'));
    await waitFor(() => expect(view.result.current.photos).toHaveLength(0));
    act(() => view.result.current.undo());
    await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
    return view;
  };
  const draft = () =>
    JSON.parse(mocks.drafts.get('view:12:91')!) as {
      photos: unknown[];
      legacyMoved?: boolean;
    };

  it('T-NINK-TRIM-1 쪽을 넘겼다가 돌아와 저장해도 옛 사진을 옮겼다는 표시를 달지 않는다', async () => {
    const view = await removeAndUndo();

    view.rerender({ pageId: 92 });
    await waitFor(() => expect(mocks.drafts.has('view:12:91')).toBe(true));
    expect(draft().photos).toEqual([]);
    expect(draft().legacyMoved).toBeUndefined();

    view.rerender({ pageId: 91 });
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    await waitFor(() => expect(view.result.current.dirty).toBe(true));
    await act(async () => view.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    const doc = JSON.parse(mocks.saveVersion.mock.calls[0]![2] as string);
    expect(doc.legacyPhotoMoved).toBeUndefined();
  });

  it('T-NINK-TRIM-2 같은 쪽에서 화면을 떠날 때 남기는 초안에도 표시가 없다', async () => {
    await removeAndUndo();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    await waitFor(() => expect(mocks.drafts.has('view:12:91')).toBe(true));
    expect(draft().photos).toEqual([]);
    expect(draft().legacyMoved).toBeUndefined();
  });
});
