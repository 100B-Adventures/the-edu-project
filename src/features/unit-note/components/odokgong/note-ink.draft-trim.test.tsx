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
    src: `data:image/jpeg;base64,${'A'.repeat(3_000_004)}`,
    legacy: true,
  }),
}));
vi.mock('@/shared/components/drawing/model/upload-ink-photo', () => ({
  uploadInkPhoto: vi.fn().mockResolvedValue({ mediaId: 'up1' }),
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
    // 시험 환경의 fetch 는 3MB data URL 을 푸는 데 2분 넘게 걸린다. 올리기 앞의 읽기만 대신한다.
    vi.stubGlobal('fetch', async () => ({ blob: async () => new Blob(['x']) }));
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
  afterEach(() => {
    mocks.drafts.clear();
    vi.unstubAllGlobals();
  });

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

  it('T-NINK-TRIM-1 쪽을 넘겼다가 돌아오면 서버 판의 옛 사진이 살아 있고 저장 판에 실린다', async () => {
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
    expect(doc.photos).toEqual([expect.objectContaining({ mediaId: 'up1' })]);
    expect(doc.legacyPhotoMoved).toBe(true);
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

  const seeded = async (lost?: { id: string }[]) => {
    mocks.versions.mockResolvedValue([
      {
        id: 1,
        versionNo: 2,
        handwriting: JSON.stringify({
          text: '',
          strokes: [],
          photos: [{ id: 'p1', mediaId: 'm1', x: 0, y: 0, w: 0.5, ar: 1 }],
        }),
      },
    ]);
    mocks.drafts.set(
      'view:12:91',
      JSON.stringify({ base: 2, strokes: [], photos: [], lost })
    );
    const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, true), {
      wrapper,
    });
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    await waitFor(() => expect(view.result.current.dirty).toBe(true));
    return view;
  };

  it('T-NINK-TRIM-3 저장된 사진이 초안에서 잘렸으면 이어 쓸 때 서버 판의 것을 살린다', async () => {
    const view = await seeded([{ id: 'p1' }]);
    expect(view.result.current.photos).toEqual([
      expect.objectContaining({ id: 'p1', mediaId: 'm1' }),
    ]);
  });

  it('T-NINK-TRIM-4 학생이 뺀 사진은 되살리지 않는다', async () => {
    const view = await seeded();
    expect(view.result.current.photos).toEqual([]);
  });
});
