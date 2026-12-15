import type { ReactNode } from 'react';

import { type Stroke } from '@/shared/components/drawing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';

const mocks = vi.hoisted(() => ({
  versions: vi.fn(),
  saveVersion: vi.fn(),
  loadDraft: vi.fn(),
  clearDraft: vi.fn(),
  saveDraft: vi.fn(),
  upload: vi.fn(),
  restore: vi.fn(),
  toStored: vi.fn(),
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: mocks.versions,
    saveVersion: mocks.saveVersion,
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: mocks.loadDraft,
  clearNoteDraft: mocks.clearDraft,
  saveNoteDraft: mocks.saveDraft,
}));
vi.mock('@/features/unit-note/lib/draft-photo', () => ({
  PhotoShrinkError: class PhotoShrinkError extends Error {},
  draftPhotoToFile: vi.fn(),
  fileToDraftPhoto: vi.fn(),
  photoToStoredBackground: mocks.toStored,
  storedBackgroundToFile: mocks.restore,
}));
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({ uploadDrawingAsync: mocks.upload }),
}));
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const stroke = (id: string): Stroke => ({
  id,
  pageNumber: 1,
  points: [
    { x: 0.1, y: 0.1 },
    { x: 0.2, y: 0.2 },
  ],
  color: '#000000',
  size: 2,
  tool: 'pen',
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

const savedJson = (extra: Record<string, unknown>) =>
  JSON.stringify({ text: '', strokes: [stroke('a')], ...extra });

describe('노트 상세 펜: 사진 참조 저장·복원과 쪽 넘김 경쟁', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadDraft.mockResolvedValue(null);
    mocks.saveVersion.mockResolvedValue({ id: 1, versionNo: 3 });
    mocks.upload.mockResolvedValue({ mediaId: 'media-1' });
    mocks.toStored.mockResolvedValue('data:image/jpeg;base64,UEhPVE8=');
  });

  it('T-INK-REFRESH-1 사진+획 저장 → 새로고침 → 편집 → 다시 저장해도 사진이 그대로 올라간다', async () => {
    // 1) 사진을 붙이고 저장: 필기 JSON 에 사진 참조가 실린다.
    mocks.versions.mockResolvedValue([]);
    const first = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(first.result.current.canAttachPhoto).toBe(true));
    const photo = new File(['p'], 'paper.jpg', { type: 'image/jpeg' });
    act(() => first.result.current.attachPhoto(photo));
    act(() => first.result.current.add(stroke('a')));
    await act(async () => first.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(1));
    const saved = mocks.saveVersion.mock.calls[0]?.[2] as string;
    expect(JSON.parse(saved).paperPhoto).toBe(
      'data:image/jpeg;base64,UEhPVE8='
    );
    first.unmount();

    // 2) 새로고침: 저장된 JSON 으로 열면 사진을 먼저 되살린 뒤 합성 그림을 숨긴다.
    const restored = new File(['p'], 'paper.jpg', { type: 'image/jpeg' });
    mocks.restore.mockResolvedValue(restored);
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 3, handwriting: saved },
    ]);
    const second = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() =>
      expect(second.result.current.paperPhoto).toBe(restored)
    );
    expect(second.result.current.hideImage).toBe(true);
    // 아직 안 바뀌었으니 저장은 잠겨 있고(N10), 고치면 열린다.
    expect(second.result.current.saving).toBe(true);

    // 3) 편집하고 다시 저장: 사진이 합성에도 필기 JSON 에도 다시 실린다.
    act(() => second.result.current.add(stroke('b')));
    expect(second.result.current.saving).toBe(false);
    await act(async () => second.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(2));
    expect(mocks.upload).toHaveBeenLastCalledWith(
      expect.objectContaining({ paperPhoto: restored })
    );
    expect(
      JSON.parse(mocks.saveVersion.mock.calls[1]?.[2] as string).paperPhoto
    ).toBe('data:image/jpeg;base64,UEhPVE8=');
  });

  it('T-INK-RACE-1 A쪽 사진 복원이 늦게 끝나도 이미 넘어간 B쪽의 저장 잠금을 풀지 않고 B 초안을 지우지 않는다', async () => {
    const slowA = deferred<File>();
    const slowB = deferred<File>();
    mocks.versions.mockImplementation((pageId: number) =>
      Promise.resolve([
        {
          id: pageId,
          versionNo: 1,
          handwriting: savedJson({
            paperPhoto: `data:image/jpeg;base64,P${pageId}`,
          }),
        },
      ])
    );
    mocks.restore.mockImplementation((url: string) =>
      url.endsWith('P1') ? slowA.promise : slowB.promise
    );
    const hook = renderHook(({ page }) => useNoteInk(12, page, 'PEN'), {
      wrapper,
      initialProps: { page: 1 },
    });
    await waitFor(() => expect(mocks.restore).toHaveBeenCalledTimes(1));
    expect(hook.result.current.saving).toBe(true);

    hook.rerender({ page: 2 });
    await waitFor(() => expect(mocks.restore).toHaveBeenCalledTimes(2));
    expect(hook.result.current.saving).toBe(true);

    // A 복원이 이제야 끝난다: B 는 아직 복원 중이라 잠금이 풀리면 안 되고, B 칸에 A 사진이 들어가도 안 된다.
    const photoA = new File(['a'], 'a.jpg');
    await act(async () => {
      slowA.resolve(photoA);
      await slowA.promise;
    });
    expect(hook.result.current.saving).toBe(true);
    expect(hook.result.current.paperPhoto).toBeNull();
    expect(mocks.clearDraft).not.toHaveBeenCalled();

    const photoB = new File(['b'], 'b.jpg');
    await act(async () => {
      slowB.resolve(photoB);
      await slowB.promise;
    });
    await waitFor(() => expect(hook.result.current.paperPhoto).toBe(photoB));
    // 복원이 끝나 잠금은 풀렸다. 아직 안 바뀌어 저장은 잠겨 있고(N10), 한 획 더하면 열린다.
    expect(hook.result.current.saving).toBe(true);
    act(() => hook.result.current.add(stroke('b')));
    expect(hook.result.current.saving).toBe(false);
  });

  it('T-INK-SHRINK-1 사진을 줄이지 못하면 원본을 담지 않고 그림도 올리지 않은 채 저장을 막는다', async () => {
    mocks.versions.mockResolvedValue([]);
    const { PhotoShrinkError } = await import(
      '@/features/unit-note/lib/draft-photo'
    );
    mocks.toStored.mockRejectedValue(new PhotoShrinkError());
    const hook = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(hook.result.current.canAttachPhoto).toBe(true));
    act(() => hook.result.current.attachPhoto(new File(['p'], 'big.jpg')));
    await act(async () => hook.result.current.save());
    await waitFor(() => expect(mocks.toStored).toHaveBeenCalled());
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.saveVersion).not.toHaveBeenCalled();
  });

  it('T-INK-PERSIST-1 (N10) 새 획을 그리고 저장하면 저장 요청에 새 획이 실리고, 새로고침해도 옛 획과 새 획이 둘 다 남는다', async () => {
    // 서버를 흉내 내는 보관소: 저장 요청 본문을 그대로 받아 두었다가 다음에 연 화면에 돌려준다(실제 저장 경로 saveInkVersion 을 거친다).
    const server: { id: number; versionNo: number; handwriting: string }[] = [
      { id: 1, versionNo: 1, handwriting: savedJson({}) },
    ];
    mocks.versions.mockImplementation(async () => [...server]);
    mocks.saveVersion.mockImplementation(
      async (_node: number, _page: number, handwriting: string) => {
        server.push({
          id: server.length + 1,
          versionNo: server.length + 1,
          handwriting,
        });
        return { id: server.length, versionNo: server.length };
      }
    );

    const first = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(first.result.current.strokes).toHaveLength(1));
    act(() => first.result.current.add(stroke('new')));
    expect(first.result.current.strokes.map((s) => s.id)).toEqual(['a', 'new']);
    await act(async () => first.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(1));
    const sent = JSON.parse(mocks.saveVersion.mock.calls[0]?.[2] as string);
    expect(sent.strokes.map((s: Stroke) => s.id)).toEqual(['a', 'new']);
    expect(mocks.upload).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ id: 'new' }),
    ]);
    first.unmount();

    const second = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(second.result.current.strokes).toHaveLength(2));
    expect(second.result.current.strokes.map((s) => s.id)).toEqual([
      'a',
      'new',
    ]);
  });

  it('T-INK-CLEAN-1 (N10) 거절: 아무것도 안 바꿨으면 저장이 잠겨 있고, 지워서 바꾸면 열린다', async () => {
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: savedJson({}) },
    ]);
    const view = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(view.result.current.strokes).toHaveLength(1));
    expect(view.result.current.saving).toBe(true);
    expect(mocks.saveVersion).not.toHaveBeenCalled();
    act(() => view.result.current.erase(['a']));
    expect(view.result.current.saving).toBe(false);
  });

  describe('저장하는 사이에 고친 것은 저장 끝에서 지워지지 않는다(코덱스 #864 1회차)', () => {
    const open = async () => {
      mocks.versions.mockResolvedValue([
        { id: 1, versionNo: 1, handwriting: savedJson({}) },
      ]);
      const slow = deferred<{ id: number; versionNo: number }>();
      mocks.saveVersion.mockReturnValue(slow.promise);
      const hook = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
      await waitFor(() => expect(hook.result.current.strokes).toHaveLength(1));
      act(() => hook.result.current.add(stroke('first')));
      act(() => hook.result.current.save());
      await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(1));
      return { hook, slow };
    };
    const finish = async (slow: {
      resolve: (v: { id: number; versionNo: number }) => void;
    }) => {
      await act(async () => {
        slow.resolve({ id: 2, versionNo: 2 });
        await Promise.resolve();
      });
      await waitFor(() => expect(mocks.clearDraft).toHaveBeenCalledTimes(0));
    };

    it('T-INK-EDIT-1 저장 중 새 획: 저장이 끝나도 저장 단추가 켜져 있고 초안이 남는다', async () => {
      const { hook, slow } = await open();
      act(() => hook.result.current.add(stroke('during')));
      await finish(slow);
      expect(hook.result.current.dirty).toBe(true);
      expect(hook.result.current.saving).toBe(false);
      expect(mocks.clearDraft).not.toHaveBeenCalled();
    });

    it('T-INK-EDIT-2 저장 중 지우개: 저장이 끝나도 저장 단추가 켜져 있고 초안이 남는다', async () => {
      const { hook, slow } = await open();
      act(() => hook.result.current.erase(['a']));
      await finish(slow);
      expect(hook.result.current.dirty).toBe(true);
      expect(hook.result.current.saving).toBe(false);
      expect(mocks.clearDraft).not.toHaveBeenCalled();
    });

    it('T-INK-EDIT-3 저장 중 사진 붙임: 저장이 끝나도 저장 단추가 켜져 있고 초안이 남는다', async () => {
      const { hook, slow } = await open();
      act(() => hook.result.current.attachPhoto(new File(['p'], 'paper.jpg')));
      await finish(slow);
      expect(hook.result.current.dirty).toBe(true);
      expect(hook.result.current.saving).toBe(false);
      expect(mocks.clearDraft).not.toHaveBeenCalled();
    });

    it('T-INK-EDIT-4 저장 중 되돌리기: 저장이 끝나도 저장 단추가 켜져 있고, 안 건드렸으면 정상으로 잠기고 초안이 지워진다', async () => {
      const { hook, slow } = await open();
      act(() => hook.result.current.undo());
      await finish(slow);
      expect(hook.result.current.dirty).toBe(true);
      expect(mocks.clearDraft).not.toHaveBeenCalled();
      // 거절 짝: 저장 중 아무것도 안 고치면 저장 뒤 잠기고 초안이 지워진다.
      hook.unmount();
      vi.clearAllMocks();
      mocks.loadDraft.mockResolvedValue(null);
      const second = await open();
      await act(async () => {
        second.slow.resolve({ id: 3, versionNo: 3 });
        await Promise.resolve();
      });
      await waitFor(() => expect(second.hook.result.current.dirty).toBe(false));
      expect(mocks.clearDraft).toHaveBeenCalledTimes(1);
    });
  });
});
