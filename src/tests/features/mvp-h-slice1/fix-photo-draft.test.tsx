import { usePhotoDraft } from '@/features/edit-shell/model/use-photo-draft';
import type { PhotoObject } from '@/shared/components/drawing';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const slots = vi.hoisted(() => ({
  map: new Map<string, string>(),
  unread: false,
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: async (key: string) => slots.map.get(key) ?? null,
  saveNoteDraft: async (key: string, value: string) => {
    slots.map.set(key, value);
  },
  clearNoteDraft: async (key: string) => {
    if (slots.unread) return false;
    slots.map.delete(key);
    return true;
  },
}));

const photo = (id: string, src: string): PhotoObject => ({
  id,
  mediaId: `m-${id}`,
  x: 0.1,
  y: 0.2,
  w: 0.5,
  ar: 1,
  src,
});
const prev = [
  photo('p1', 'https://cdn.example/p1.png'),
  photo('p2', 'https://cdn.example/p2.png'),
];
const added = photo('n1', 'data:image/png;base64,AAAA');
const base = { versionNo: 1, photos: prev };
const sig = (list: PhotoObject[]) => list.map((item) => item.id).join();
const isBase = (list: PhotoObject[]) => sig(list) === sig(prev);

const leave = async (photos: PhotoObject[]) => {
  const view = renderHook(() =>
    usePhotoDraft('k', { photos, setPhotos: vi.fn() }, isBase, {
      restore: false,
      base,
    })
  );
  await act(async () => {
    window.dispatchEvent(new Event('pagehide'));
    await new Promise((done) => setTimeout(done, 20));
  });
  view.unmount();
  const raw = slots.map.get('k');
  return raw
    ? (JSON.parse(raw) as {
        base?: number;
        photos: { id: string; dataUrl: string | null }[];
      })
    : null;
};

beforeEach(() => {
  slots.map.clear();
  slots.unread = false;
  window.localStorage.clear();
  // 다른 출처의 그림은 바이트를 못 읽는다.
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('CORS'));
});
afterEach(() => vi.restoreAllMocks());

describe('풀이 사진 초안', () => {
  it('T-PHOTO-BASE-1 이전 판 2장 + 새 사진 1장: 초안에 3장이 남고 이전 판 사진은 서버 참조만 담는다', async () => {
    const draft = await leave([...prev, added]);
    expect(draft?.base).toBe(1);
    expect(draft?.photos.map((item) => [item.id, item.dataUrl])).toEqual([
      ['p1', null],
      ['p2', null],
      ['n1', added.src],
    ]);
  });

  it('T-PHOTO-BASE-2 이전 판에서 1장을 뺀 초안: 뺀 사진은 담기지 않는다', async () => {
    const draft = await leave([...prev.slice(1), added]);
    expect(draft?.photos.map((item) => item.id)).toEqual(['p2', 'n1']);
  });

  it('T-PHOTO-BASE-3 이전 판 사진을 모두 뺀 것도 초안이다(지우지 않고 빈 목록으로 남긴다)', async () => {
    const draft = await leave([]);
    expect(draft?.photos).toEqual([]);
  });

  it('T-PHOTO-SUBMIT-1 거절: 낸 사진은 화면을 떠날 때 다시 초안으로 남기지 않는다', async () => {
    const view = renderHook(() =>
      usePhotoDraft('k', { photos: [added], setPhotos: vi.fn() })
    );
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
      view.result.current.clear();
    });
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(slots.map.has('k')).toBe(false);
  });

  it('T-PHOTO-ASK-1 못 읽은 채 낸 뒤 남은 초안은 자동으로 깔지 않고 묻는다. 이어 쓰면 깔린다', async () => {
    const stored = JSON.stringify({
      strokes: [],
      photos: [{ ...added, src: undefined, dataUrl: added.src }],
    });
    slots.map.set('k', stored);
    slots.unread = true;
    const first = renderHook(() =>
      usePhotoDraft('k', { photos: [], setPhotos: vi.fn() }, undefined, {
        restore: false,
      })
    );
    await act(async () => {
      first.result.current.clear();
      await new Promise((done) => setTimeout(done, 20));
    });
    first.unmount();
    slots.unread = false;

    const setPhotos = vi.fn();
    const next = renderHook(() =>
      usePhotoDraft('k', { photos: [], setPhotos })
    );
    await act(() => new Promise((done) => setTimeout(done, 2100)));
    expect(setPhotos).not.toHaveBeenCalled();
    expect(next.result.current.pending).toBe(true);
    expect(slots.map.get('k')).toBe(stored);

    act(() => next.result.current.resume());
    expect(setPhotos).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'n1' }),
    ]);
    expect(next.result.current.pending).toBe(false);
  });
});
