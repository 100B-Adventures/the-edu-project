import type { PhotoObject } from '@/shared/components/drawing';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePhotoDraft } from './use-photo-draft';

const store = vi.hoisted(() => ({
  load: vi.fn(),
  save: vi.fn(),
  clear: vi.fn(),
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: store.load,
  saveNoteDraft: store.save,
  clearNoteDraft: store.clear,
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));

const photo = (id: string, extra: Partial<PhotoObject> = {}): PhotoObject => ({
  id,
  mediaId: `m-${id}`,
  x: 0.1,
  y: 0.2,
  w: 0.6,
  ar: 0.75,
  ...extra,
});

describe('PR-4 풀이 화면 사진 초안 (TC-320-14g)', () => {
  beforeEach(() => {
    store.load.mockReset();
    store.save.mockReset().mockResolvedValue(undefined);
    store.clear.mockReset().mockResolvedValue(undefined);
  });

  it('TC-320-14g 이 기기에 남은 사진 초안이 있고 화면에 사진이 없으면 사진을 되살린다', async () => {
    store.load.mockResolvedValue(
      JSON.stringify({
        strokes: [],
        photos: [{ ...photo('a'), dataUrl: 'data:image/png;base64,AA' }],
      })
    );
    const setPhotos = vi.fn();
    renderHook(() =>
      usePhotoDraft('solve-photos:1', { photos: [], setPhotos })
    );
    await waitFor(() => expect(setPhotos).toHaveBeenCalledTimes(1));
    const restored = setPhotos.mock.calls[0]![0] as PhotoObject[];
    expect(restored[0]).toMatchObject({
      id: 'a',
      mediaId: 'm-a',
      src: 'data:image/png;base64,AA',
    });
  });

  it('TC-320-14h 거절: 그 사이 새로 붙인 사진이 있으면 초안이 덮어쓰지 않고, 사진이 하나도 없으면 초안을 지운다', async () => {
    store.load.mockResolvedValue(
      JSON.stringify({ strokes: [], photos: [photo('old')] })
    );
    const setPhotos = vi.fn();
    renderHook(() =>
      usePhotoDraft('solve-photos:2', { photos: [photo('new')], setPhotos })
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(setPhotos).not.toHaveBeenCalled();

    vi.useFakeTimers({ shouldAdvanceTime: true });
    store.load.mockResolvedValue(null);
    renderHook(() =>
      usePhotoDraft('solve-photos:3', { photos: [], setPhotos })
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(store.clear).toHaveBeenCalledWith('solve-photos:3');
    vi.useRealTimers();
  });

  it('TC-320-14i 사진을 바꾸면 2초 뒤 초안으로 남기고, 서버 사진은 mediaId 만 담는다(빈 개체 없음)', async () => {
    store.load.mockResolvedValue(null);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const setPhotos = vi.fn();
    renderHook(() =>
      usePhotoDraft('blank-photos:4', { photos: [photo('s')], setPhotos })
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(store.save).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(store.save.mock.calls[0]![1] as string) as {
      photos: Array<{ mediaId: string; dataUrl: string | null }>;
    };
    expect(saved.photos).toHaveLength(1);
    expect(saved.photos[0]).toMatchObject({ mediaId: 'm-s', dataUrl: null });
    vi.useRealTimers();
  });

  it('TC-320-14j 풀이노트: 이전 판 사진 그대로면 초안을 남기지 않고(지움), 바꾼 사진은 남긴다', async () => {
    store.load.mockResolvedValue(null);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const setPhotos = vi.fn();
    const base = [photo('v1')];
    const isBase = (list: PhotoObject[]) =>
      list.map((p) => p.id).join() === base.map((p) => p.id).join();
    renderHook(() =>
      usePhotoDraft('solnote-photos:9', { photos: base, setPhotos }, isBase)
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(store.save).not.toHaveBeenCalled();
    expect(store.clear).toHaveBeenCalledWith('solnote-photos:9');
    renderHook(() =>
      usePhotoDraft(
        'solnote-photos:10',
        { photos: [photo('v1'), photo('new')], setPhotos },
        isBase
      )
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(store.save).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
