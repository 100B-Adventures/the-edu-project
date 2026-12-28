import type { ReactNode } from 'react';
import { toast } from 'react-toastify';

import {
  type PhotoObject,
  PhotoUploadError,
  type Stroke,
} from '@/shared/components/drawing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';

const mocks = vi.hoisted(() => ({
  versions: vi.fn(),
  saveVersion: vi.fn(),
  photoUrls: vi.fn(),
  loadDraft: vi.fn(),
  clearDraft: vi.fn(),
  saveDraft: vi.fn(),
  upload: vi.fn(),
  uploadPhoto: vi.fn(),
  legacy: vi.fn(),
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: mocks.versions,
    saveVersion: mocks.saveVersion,
    photoUrls: mocks.photoUrls,
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: mocks.loadDraft,
  clearNoteDraft: mocks.clearDraft,
  saveNoteDraft: mocks.saveDraft,
}));
vi.mock('@/features/unit-note/lib/ink-draft', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/unit-note/lib/ink-draft')
  >()),
  legacyPhotoToObject: mocks.legacy,
}));
vi.mock(
  '@/shared/components/drawing/model/upload-ink-photo',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/shared/components/drawing/model/upload-ink-photo')
    >()),
    uploadInkPhoto: mocks.uploadPhoto,
  })
);
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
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
    mocks.photoUrls.mockResolvedValue({ urls: {} });
    mocks.uploadPhoto.mockResolvedValue({
      mediaId: 'media-photo',
      ar: 0.75,
      naturalWidth: 1200,
      bytes: 1000,
      src: 'blob:photo-1',
    });
  });

  const photoFile = () => new File(['p'], 'paper.jpg', { type: 'image/jpeg' });
  const attach = async (hook: {
    result: { current: { attachPhoto: (f: File) => Promise<boolean> } };
  }) => {
    let ok = false;
    await act(async () => {
      ok = await hook.result.current.attachPhoto(photoFile());
    });
    return ok;
  };

  it('T-INK-REFRESH-1 사진+획 저장 → 새로고침 → 편집 → 다시 저장해도 사진이 mediaId 로 그대로 실린다', async () => {
    // 1) 사진을 붙이고 저장: 판 JSON v2 에 사진 개체(mediaId·자리·크기)가 실린다.
    mocks.versions.mockResolvedValue([]);
    const first = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(first.result.current.locked).toBe(false));
    expect(await attach(first)).toBe(true);
    expect(first.result.current.photos).toHaveLength(1);
    act(() => first.result.current.add(stroke('a')));
    await act(async () => first.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(1));
    const saved = mocks.saveVersion.mock.calls[0]?.[2] as string;
    const savedDoc = JSON.parse(saved);
    expect(savedDoc.v).toBe(2);
    expect(savedDoc.photos).toHaveLength(1);
    expect(savedDoc.photos[0].mediaId).toBe('media-photo');
    expect(savedDoc.paperPhoto).toBeUndefined();
    first.unmount();

    // 2) 새로고침: 저장된 JSON 으로 열면 사진 개체가 돌아오고 보이는 주소는 NB-23 으로 받는다. 합성 그림은 숨는다.
    mocks.photoUrls.mockResolvedValue({
      urls: { 'media-photo': 'https://cdn.example/photo.jpg' },
    });
    mocks.versions.mockResolvedValue([
      { id: 2, versionNo: 2, handwriting: null }, // 옛 판은 본문 없이 온다
      { id: 1, versionNo: 3, handwriting: saved },
    ]);
    const second = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(second.result.current.photos).toHaveLength(1));
    await waitFor(() =>
      expect(second.result.current.photoUrls['media-photo']).toBe(
        'https://cdn.example/photo.jpg'
      )
    );
    expect(second.result.current.hideImage).toBe(true);
    // 아직 안 바뀌었으니 저장은 잠겨 있고(N10), 고치면 열린다.
    expect(second.result.current.saving).toBe(true);

    // 3) 편집하고 다시 저장: 사진이 합성에도 판 JSON 에도 다시 실린다.
    act(() => second.result.current.add(stroke('b')));
    expect(second.result.current.saving).toBe(false);
    await act(async () => second.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(2));
    expect(mocks.upload).toHaveBeenLastCalledWith(
      expect.objectContaining({
        photos: [expect.objectContaining({ mediaId: 'media-photo' })],
        urls: { 'media-photo': 'https://cdn.example/photo.jpg' },
      })
    );
    expect(
      JSON.parse(mocks.saveVersion.mock.calls[1]?.[2] as string).photos[0]
        .mediaId
    ).toBe('media-photo');
  });

  it('T-INK-RACE-1 A쪽 옛 사진 복원이 늦게 끝나도 이미 넘어간 B쪽의 저장 잠금을 풀지 않고 B 초안을 지우지 않는다', async () => {
    const slowA = deferred<PhotoObject | null>();
    const slowB = deferred<PhotoObject | null>();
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
    mocks.legacy.mockImplementation((url: string) =>
      url.endsWith('P1') ? slowA.promise : slowB.promise
    );
    const hook = renderHook(({ page }) => useNoteInk(12, page, 'PEN'), {
      wrapper,
      initialProps: { page: 1 },
    });
    await waitFor(() => expect(mocks.legacy).toHaveBeenCalledTimes(1));
    expect(hook.result.current.saving).toBe(true);

    hook.rerender({ page: 2 });
    await waitFor(() => expect(mocks.legacy).toHaveBeenCalledTimes(2));
    expect(hook.result.current.saving).toBe(true);

    // A 복원이 이제야 끝난다: B 는 아직 복원 중이라 잠금이 풀리면 안 되고, B 칸에 A 사진이 들어가도 안 된다.
    const photoOf = (id: string): PhotoObject => ({
      id,
      mediaId: null,
      x: 0.1,
      y: 0.1,
      w: 0.6,
      ar: 0.75,
      src: `data:image/jpeg;base64,${id}`,
      legacy: true,
    });
    await act(async () => {
      slowA.resolve(photoOf('A'));
      await slowA.promise;
    });
    expect(hook.result.current.saving).toBe(true);
    expect(hook.result.current.photos).toHaveLength(0);
    expect(mocks.clearDraft).not.toHaveBeenCalled();

    await act(async () => {
      slowB.resolve(photoOf('B'));
      await slowB.promise;
    });
    await waitFor(() =>
      expect(hook.result.current.photos.map((p) => p.id)).toEqual(['B'])
    );
    // 복원이 끝나 잠금은 풀렸다. 아직 안 바뀌어 저장은 잠겨 있고(N10), 한 획 더하면 열린다.
    expect(hook.result.current.saving).toBe(true);
    act(() => hook.result.current.add(stroke('b')));
    expect(hook.result.current.saving).toBe(false);
  });

  it('T-INK-SHRINK-1 거절: 사진을 올리지 못하면 개체가 생기지 않고 장수가 그대로이며 저장할 것도 없다', async () => {
    mocks.versions.mockResolvedValue([]);
    const { PhotoUploadError } = await import(
      '@/shared/components/drawing/model/upload-ink-photo'
    );
    mocks.uploadPhoto.mockRejectedValue(new PhotoUploadError('size'));
    const hook = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(hook.result.current.canAttachPhoto).toBe(true));
    expect(await attach(hook)).toBe(false);
    expect(hook.result.current.photos).toHaveLength(0);
    expect(hook.result.current.saving).toBe(true);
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
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        strokes: [
          expect.objectContaining({ id: 'a' }),
          expect.objectContaining({ id: 'new' }),
        ],
      })
    );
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
      await attach(hook);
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

  describe('B2 올린 사진 쪽의 옛 종이 사진은 저장해도 남는다', () => {
    const legacyObject = {
      id: 'old',
      mediaId: null,
      x: 0,
      y: 0,
      w: 1,
      ar: 1,
      src: 'data:image/jpeg;base64,AAAA',
      legacy: true,
    };
    const open = async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({ blob: async () => new Blob(['p']) }))
      );
      mocks.legacy.mockResolvedValue(legacyObject);
      mocks.versions.mockResolvedValue([
        {
          id: 1,
          versionNo: 2,
          handwriting: savedJson({ paperPhoto: legacyObject.src }),
        },
      ]);
      const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, true), {
        wrapper,
      });
      await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
      await waitFor(() => expect(view.result.current.locked).toBe(false));
      act(() => view.result.current.add(stroke('b')));
      return view;
    };
    afterEach(() => vi.unstubAllGlobals());

    it('T-NINK-B2-1 저장한 새 판에 사진이 mediaId 로 실리고 올린 원본 그림은 새로 만들지 않는다', async () => {
      const view = await open();
      await act(async () => view.result.current.save());
      await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
      const [, , handwriting, mediaId] = mocks.saveVersion.mock.calls[0]!;
      expect(JSON.parse(handwriting as string).photos).toEqual([
        expect.objectContaining({ mediaId: 'media-photo' }),
      ]);
      expect(mediaId).toBeUndefined();
      expect(mocks.upload).not.toHaveBeenCalled();
    });

    const savedDocAt = async (
      view: { result: { current: { save: () => void } } },
      at = 0
    ) => {
      await act(async () => view.result.current.save());
      await waitFor(() =>
        expect(mocks.saveVersion).toHaveBeenCalledTimes(at + 1)
      );
      return JSON.parse(mocks.saveVersion.mock.calls[at]![2] as string);
    };

    it('T-NINK-B3-1 옛 사진을 개체로 옮겨 저장하면 옮겨 다뤘다는 표시가 실린다', async () => {
      const view = await open();
      expect((await savedDocAt(view)).legacyPhotoMoved).toBe(true);
    });

    it('T-NINK-B3-2 학생이 옛 사진을 지우고 저장해도 표시가 실리고 초안에도 남는다', async () => {
      const view = await open();
      act(() => view.result.current.photoActions.remove('old'));
      await act(async () => view.result.current.keepDraft());
      expect(
        JSON.parse(mocks.saveDraft.mock.calls.at(-1)![1] as string).legacyMoved
      ).toBe(true);
      const doc = await savedDocAt(view);
      expect(doc.photos).toEqual([]);
      expect(doc.legacyPhotoMoved).toBe(true);
    });

    it('T-NINK-B3-3 옛 사진이 없는 판에 새 사진을 붙여 저장하면 표시를 넣지 않는다', async () => {
      mocks.versions.mockResolvedValue([
        { id: 1, versionNo: 2, handwriting: savedJson({}) },
      ]);
      const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, true), {
        wrapper,
      });
      await waitFor(() => expect(view.result.current.locked).toBe(false));
      expect(await attach(view)).toBe(true);
      expect(await savedDocAt(view)).not.toHaveProperty('legacyPhotoMoved');
    });

    it('T-NINK-B3-4 표시가 있는 판을 이어 저장하면 표시가 이어진다', async () => {
      mocks.versions.mockResolvedValue([
        {
          id: 1,
          versionNo: 2,
          handwriting: savedJson({ legacyPhotoMoved: true }),
        },
      ]);
      const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, true), {
        wrapper,
      });
      await waitFor(() => expect(view.result.current.locked).toBe(false));
      act(() => view.result.current.add(stroke('b')));
      expect((await savedDocAt(view)).legacyPhotoMoved).toBe(true);
    });

    it('T-NINK-B3-5 거절: 옛 사진이 빠진 초안을 이어 저장하면 표시를 넣지 않는다', async () => {
      mocks.loadDraft.mockResolvedValue(
        JSON.stringify({ base: 2, strokes: [stroke('a')], photos: [] })
      );
      const view = await (async () => {
        mocks.legacy.mockResolvedValue(legacyObject);
        mocks.versions.mockResolvedValue([
          {
            id: 1,
            versionNo: 2,
            handwriting: savedJson({ paperPhoto: legacyObject.src }),
          },
        ]);
        const hook = renderHook(
          () => useNoteInk(12, 91, 'UPLOAD', true, true),
          { wrapper }
        );
        await waitFor(() => expect(hook.result.current.locked).toBe(false));
        return hook;
      })();
      expect(await savedDocAt(view)).not.toHaveProperty('legacyPhotoMoved');
    });

    it('T-NINK-M1 저장이 실패해 다시 저장해도 같은 사진은 한 번만 올린다', async () => {
      mocks.saveVersion.mockRejectedValueOnce(new Error('network'));
      const view = await open();
      await act(async () => view.result.current.save());
      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(view.result.current.photos[0]?.mediaId).toBe('media-photo');
      const doc = await savedDocAt(view, 1);
      expect(doc.photos).toEqual([
        expect.objectContaining({ mediaId: 'media-photo' }),
      ]);
      expect(mocks.uploadPhoto).toHaveBeenCalledTimes(1);
    });

    it('T-NINK-B2-2 거절: 사진 올리기가 실패하면 저장하지 않고 알리며 획과 사진이 남는다', async () => {
      mocks.uploadPhoto.mockRejectedValue(new PhotoUploadError('network'));
      const view = await open();
      await act(async () => view.result.current.save());
      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(mocks.saveVersion).not.toHaveBeenCalled();
      expect(view.result.current.photos).toHaveLength(1);
      expect(view.result.current.strokes).toHaveLength(2);
    });

    it('T-NINK-B2-3 쓰기 화면에서 옮긴 초안의 사진(dataUrl 만)도 저장 뒤 남는다', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({ blob: async () => new Blob(['p']) }))
      );
      mocks.versions.mockResolvedValue([]);
      mocks.loadDraft.mockResolvedValue(
        JSON.stringify({
          strokes: [stroke('a')],
          photos: [
            {
              id: 'd1',
              mediaId: null,
              x: 0,
              y: 0,
              w: 1,
              ar: 1,
              dataUrl: legacyObject.src,
            },
          ],
        })
      );
      const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD'), {
        wrapper,
      });
      await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
      await waitFor(() => expect(view.result.current.saving).toBe(false));
      await act(async () => view.result.current.save());
      await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
      expect(
        JSON.parse(mocks.saveVersion.mock.calls[0]![2] as string).photos
      ).toEqual([expect.objectContaining({ mediaId: 'media-photo' })]);
    });
  });
});

describe('저장본보다 앞선 기기 초안(M-07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.photoUrls.mockResolvedValue({ urls: {} });
    mocks.upload.mockResolvedValue({ mediaId: 'media-1' });
    mocks.versions.mockResolvedValue([
      { id: 2, versionNo: 2, handwriting: savedJson({}) },
    ]);
  });
  const oldDraft = (base?: number) =>
    JSON.stringify({ base, strokes: [stroke('old'), stroke('old2')] });
  const open = async () => {
    const hook = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
    await waitFor(() => expect(mocks.loadDraft).toHaveBeenCalled());
    await act(async () => undefined);
    return hook;
  };

  it.each([
    ['판 번호가 낮은', 1],
    ['판 번호가 없는 옛', undefined],
  ])(
    'T-INK-STALE-1 %s 초안은 저장본 위에 깔지 않고 묻는다',
    async (_name, base) => {
      mocks.loadDraft.mockResolvedValue(oldDraft(base));
      const hook = await open();
      expect(hook.result.current.strokes.map((s) => s.id)).toEqual(['a']);
      expect(hook.result.current.dirty).toBe(false);
      expect(hook.result.current.staleDraft).toBe(true);
      expect(mocks.clearDraft).not.toHaveBeenCalled();
      act(() => hook.result.current.resumeDraft());
      expect(hook.result.current.strokes.map((s) => s.id)).toEqual([
        'old',
        'old2',
      ]);
      expect(hook.result.current.dirty).toBe(true);
    }
  );

  it('T-INK-STALE-2 지금 판에서 쓴 초안은 전처럼 이어서 깐다', async () => {
    mocks.loadDraft.mockResolvedValue(oldDraft(2));
    const hook = await open();
    expect(hook.result.current.strokes).toHaveLength(2);
    expect(hook.result.current.staleDraft).toBe(false);
  });

  it('T-INK-STALE-3 지우면 저장본이 남고 초안 칸을 비운다', async () => {
    mocks.loadDraft.mockResolvedValue(oldDraft(1));
    const hook = await open();
    act(() => hook.result.current.discardDraft());
    expect(mocks.clearDraft).toHaveBeenCalledWith('view:12:91');
    expect(hook.result.current.staleDraft).toBe(false);
    expect(hook.result.current.strokes.map((s) => s.id)).toEqual(['a']);
  });
});

describe('저장 안 한 글이 사라지는 순서(#935 B1·B2)', () => {
  const saved = [{ id: 2, versionNo: 2, handwriting: savedJson({}) }];
  const draft = (base: number) =>
    JSON.stringify({ base, strokes: [stroke('mine')] });
  const ids = (hook: { result: { current: { strokes: Stroke[] } } }) =>
    hook.result.current.strokes.map((s) => s.id);
  const sleep = (ms: number) =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const mount = (client: QueryClient) =>
    renderHook(({ page }) => useNoteInk(12, page, 'PEN'), {
      initialProps: { page: 91 },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
  const client = () =>
    new QueryClient({ defaultOptions: { queries: { retry: false } } });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.photoUrls.mockResolvedValue({ urls: {} });
    mocks.upload.mockResolvedValue({ mediaId: 'media-1' });
    mocks.saveVersion.mockResolvedValue({ id: 3, versionNo: 3 });
    mocks.saveDraft.mockResolvedValue(undefined);
    mocks.loadDraft.mockResolvedValue(draft(2));
  });

  it('T-INK-LOAD-1 다시 읽기가 실패해도 캐시의 저장본과 초안을 깐다', async () => {
    const cache = client();
    cache.setQueryData(['unit-note', 'page-versions', 91], saved);
    mocks.versions.mockRejectedValue(new Error('500'));
    const hook = mount(cache);
    await waitFor(() => expect(ids(hook)).toEqual(['mine']));
  });

  it('T-INK-LOAD-2 캐시도 없이 실패하면 손·저장·초안 쓰기를 막고, 다시 불러오면 초안이 그대로 온다', async () => {
    mocks.versions.mockRejectedValue(new Error('500'));
    const hook = mount(client());
    await waitFor(() => expect(mocks.versions).toHaveBeenCalled());
    await sleep(50);
    act(() => hook.result.current.add(stroke('new')));
    await sleep(2300);
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    expect(hook.result.current.saving).toBe(true);
    expect(hook.result.current.clean).toBe(false);
    act(() => hook.result.current.save());
    expect(mocks.saveVersion).not.toHaveBeenCalled();
    expect(hook.result.current.loadFailed).toBe(true);
    mocks.versions.mockResolvedValue(saved);
    act(() => hook.result.current.retry());
    await waitFor(() => expect(ids(hook)).toEqual(['mine']));
  });

  it('T-INK-LOAD-3 읽는 동안 그은 획은 받지 않고 초안을 덮지 않는다', async () => {
    const list = deferred<typeof saved>();
    mocks.versions.mockReturnValue(list.promise);
    const hook = mount(client());
    act(() => hook.result.current.add(stroke('early')));
    await sleep(2300);
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    await act(async () => list.resolve(saved));
    await waitFor(() => expect(ids(hook)).toEqual(['mine']));
  });

  it('T-INK-LOAD-4 이어 쓰기/지우기를 묻는 동안에는 초안 칸에 쓰지 않는다', async () => {
    const list = deferred<typeof saved>();
    mocks.versions.mockReturnValue(list.promise);
    mocks.loadDraft.mockResolvedValue(draft(1));
    const hook = mount(client());
    act(() => hook.result.current.add(stroke('early')));
    await act(async () => list.resolve(saved));
    await waitFor(() => expect(hook.result.current.staleDraft).toBe(true));
    act(() => hook.result.current.add(stroke('while-asking')));
    await sleep(2300);
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    expect(ids(hook)).toEqual(['a']);
  });

  it('T-INK-LOAD-5 쓰고 2초 안에 쪽을 넘겨도 그 쪽의 초안이 남는다', async () => {
    mocks.versions.mockResolvedValue(saved);
    mocks.loadDraft.mockResolvedValue(null);
    const hook = mount(client());
    await waitFor(() => expect(ids(hook)).toEqual(['a']));
    await sleep(20);
    act(() => hook.result.current.add(stroke('b')));
    hook.rerender({ page: 92 });
    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalled());
    expect(mocks.saveDraft.mock.calls[0]?.[0]).toBe('view:12:91');
    const kept = JSON.parse(mocks.saveDraft.mock.calls[0]?.[1] as string);
    expect(kept.base).toBe(2);
    expect(kept.strokes.map((s: Stroke) => s.id)).toEqual(['a', 'b']);
  });

  it('T-INK-LOAD-6 초안 칸을 못 읽었으면 자동 저장이 덮지 않는다', async () => {
    mocks.versions.mockResolvedValue(saved);
    mocks.loadDraft.mockImplementation(
      async (_key: string, onError?: () => void) => {
        onError?.();
        return null;
      }
    );
    const hook = mount(client());
    await waitFor(() => expect(ids(hook)).toEqual(['a']));
    await sleep(20);
    act(() => hook.result.current.add(stroke('b')));
    await sleep(2300);
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    expect(hook.result.current.canKeepDraft).toBe(false);
  });

  it('T-INK-LOAD-7 저장하는 사이 쪽을 넘기면 저장한 쪽의 초안만 치운다', async () => {
    mocks.versions.mockResolvedValue(saved);
    mocks.loadDraft.mockResolvedValue(null);
    const result = deferred<{ id: number; versionNo: number }>();
    mocks.saveVersion.mockReturnValue(result.promise);
    const hook = mount(client());
    await waitFor(() => expect(ids(hook)).toEqual(['a']));
    await sleep(20);
    act(() => hook.result.current.add(stroke('b')));
    act(() => hook.result.current.save());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    hook.rerender({ page: 92 });
    await act(async () => result.resolve({ id: 3, versionNo: 3 }));
    await waitFor(() => expect(mocks.clearDraft).toHaveBeenCalled());
    expect(mocks.clearDraft.mock.calls).toEqual([['view:12:91']]);
  });

  it.each([
    [
      '옛 종이 사진을 바꾸지 못함',
      savedJson({ paperPhoto: 'data:image/jpeg;base64,X' }),
    ],
    ['저장 판을 해석하지 못함', '{깨진 값'],
  ])(
    'T-INK-UNREAD-1 %s: 잠긴 채로 두고 저장하지 않는다',
    async (_name, handwriting) => {
      mocks.loadDraft.mockReset();
      mocks.loadDraft.mockResolvedValue(null);
      mocks.legacy.mockResolvedValue(null);
      mocks.versions.mockResolvedValue([{ id: 1, versionNo: 3, handwriting }]);
      const hook = renderHook(() => useNoteInk(12, 91, 'PEN'), { wrapper });
      await waitFor(() => expect(mocks.versions).toHaveBeenCalled());
      // 복원과 초안 읽기가 끝날 시간
      await act(() => new Promise((done) => setTimeout(done, 500)));
      expect(hook.result.current.locked).toBe(true);
      act(() => hook.result.current.add(stroke('new')));
      await act(async () => void (await hook.result.current.save()));
      expect(mocks.saveVersion).not.toHaveBeenCalled();
    }
  );

  it.each([
    [true, true],
    [false, false],
  ])(
    'T-NINK-REPLACED 올린 사진 쪽 그림은 옛 저장이 바꾼 쪽(%s)에서만 감춘다',
    async (replaced, hidden) => {
      mocks.versions.mockResolvedValue([
        {
          id: 1,
          versionNo: 1,
          handwriting: JSON.stringify({
            v: 2,
            strokes: [stroke('a')],
            photos: [],
          }),
        },
      ]);
      const view = renderHook(
        () => useNoteInk(12, 91, 'UPLOAD', true, replaced),
        { wrapper }
      );
      await waitFor(() => expect(view.result.current.strokes).toHaveLength(1));
      expect(view.result.current.hideImage).toBe(hidden);
    }
  );
});
