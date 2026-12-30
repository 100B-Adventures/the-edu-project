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
  legacyPhotoToObject: async () => (
    await mocks.gate,
    {
      id: 'old',
      mediaId: null,
      x: 0,
      y: 0,
      w: 1,
      ar: 1,
      src: 'data:image/jpeg;base64,AAAA',
      legacy: true,
    }
  ),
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
    mocks.gate = null;
    mocks.saveVersion.mockResolvedValue({ id: 2, versionNo: 2 });
    mocks.versions.mockResolvedValue([
      {
        id: 1,
        versionNo: 1,
        handwriting: JSON.stringify({ text: '', strokes: [] }),
      },
    ]);
  });
  const render = (imageReplaced: boolean, source = 'UPLOAD') =>
    renderHook(
      ({ replaced, pageId }) => useNoteInk(12, pageId, source, true, replaced),
      { wrapper, initialProps: { replaced: imageReplaced, pageId: 91 } }
    );
  const open = async (imageReplaced: boolean, source = 'UPLOAD') => {
    const view = render(imageReplaced, source);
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
    view.rerender({ replaced: false, pageId: 91 });
    await waitFor(() => expect(view.result.current.hideImage).toBe(false));
    view.rerender({ replaced: true, pageId: 91 });
    await waitFor(() => expect(view.result.current.hideImage).toBe(true));
  });

  it('T-NINK-SAVE-3 필기를 못 읽은 쪽은 상세가 바뀌어도 원본을 감추지 않는다', async () => {
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: 'broken' },
    ]);
    const view = render(false);
    await waitFor(() => expect(view.result.current.strokes).toHaveLength(0));
    await act(async () => undefined);
    view.rerender({ replaced: true, pageId: 91 });
    await act(async () => undefined);
    expect(view.result.current.locked).toBe(true);
    expect(view.result.current.hideImage).toBe(false);
  });

  it('T-NINK-SAVE-4 읽는 중에는 감추지 않고, 다 읽으면 가장 새 값을 따른다', async () => {
    let done = () => {};
    mocks.versions.mockResolvedValue([
      {
        id: 1,
        versionNo: 1,
        handwriting: JSON.stringify({
          text: '',
          strokes: [],
          paperPhoto: 'data:image/jpeg;base64,AAAA',
        }),
      },
    ]);
    mocks.gate = new Promise<void>((resolve) => (done = resolve));
    const view = render(true);
    await act(async () => undefined);
    view.rerender({ replaced: false, pageId: 91 });
    view.rerender({ replaced: true, pageId: 91 });
    await act(async () => undefined);
    expect(view.result.current.hideImage).toBe(false);
    view.rerender({ replaced: false, pageId: 91 });
    await act(async () => done());
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    expect(view.result.current.hideImage).toBe(false);
  });

  it('T-NINK-SAVE-5 저장 뒤 고치는 중에 상세가 도착해도 고친 것과 되돌리기가 남는다', async () => {
    const stroke = {
      tool: 'pen',
      points: [
        [0, 0],
        [1, 1],
      ],
    };
    mocks.versions.mockResolvedValue([
      {
        id: 1,
        versionNo: 1,
        handwriting: JSON.stringify({
          text: '',
          strokes: [stroke],
          photos: [{ id: 'p1', mediaId: 'm1', x: 0, y: 0, w: 0.5, ar: 1 }],
        }),
      },
    ]);
    const view = await open(true);
    act(() => view.result.current.photoActions.remove('p1'));
    await waitFor(() => expect(view.result.current.photos).toHaveLength(0));
    view.rerender({ replaced: false, pageId: 91 });
    await act(async () => undefined);
    expect(view.result.current.strokes).toHaveLength(1);
    expect(view.result.current.photos).toHaveLength(0);
    expect(view.result.current.dirty).toBe(true);
    act(() => view.result.current.undo());
    await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
  });

  it('T-NINK-SAVE-6 쪽을 넘기면 앞 쪽의 감춤이 따라오지 않는다', async () => {
    const view = await open(true);
    expect(view.result.current.hideImage).toBe(true);
    view.rerender({ replaced: false, pageId: 92 });
    await waitFor(() => expect(view.result.current.locked).toBe(false));
    expect(view.result.current.hideImage).toBe(false);
  });

  it('T-NINK-SAVE-7 직접 쓴 쪽은 상세가 바뀌어도 감춤이 그대로다', async () => {
    const view = await open(false, 'PEN');
    expect(view.result.current.hideImage).toBe(false);
    view.rerender({ replaced: true, pageId: 91 });
    await act(async () => undefined);
    expect(view.result.current.hideImage).toBe(false);
  });

  it('T-NINK-SAVE-8 처음 저장한 뒤 상세가 감춤을 알리면 원본을 감춘다', async () => {
    mocks.versions.mockResolvedValue([]);
    const view = await open(false);
    await act(async () => view.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    await act(async () => undefined);
    view.rerender({ replaced: true, pageId: 91 });
    await waitFor(() => expect(view.result.current.hideImage).toBe(true));
  });
});
