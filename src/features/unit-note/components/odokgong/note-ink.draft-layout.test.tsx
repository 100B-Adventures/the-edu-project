import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { legacyPhotoToObject } from '../../lib/ink-draft';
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

const BIG = `data:image/jpeg;base64,${'A'.repeat(3_000_004)}`;
const version = (versionNo: number, document: object) => ({
  id: versionNo,
  versionNo,
  handwriting: JSON.stringify({ text: '', strokes: [], ...document }),
});
const saved = (id: string) => ({
  id,
  mediaId: `m-${id}`,
  x: 0,
  y: 0,
  w: 0.5,
  ar: 1,
});
const open = async () => {
  const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, true), {
    wrapper,
  });
  await waitFor(() => expect(view.result.current.locked).toBe(false));
  return view;
};
const draft = () => JSON.parse(mocks.drafts.get('view:12:91')!);
const leave = () => act(() => void window.dispatchEvent(new Event('pagehide')));

describe('노트 상세 펜: 초안에서 잘린 사진의 자리와 옛 배경', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.drafts.clear();
    // 그림을 읽는 일은 시험 환경에 없다. 크기만 알려 준다.
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 500;
        naturalHeight = 400;
        onload: (() => void) | null = null;
        set src(_: string) {
          queueMicrotask(() => this.onload?.());
        }
      }
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('T-NINK-LAY-1 초안에서 잘린 사진의 자리·크기·순서를 적는다', async () => {
    mocks.versions.mockResolvedValue([version(1, { paperPhoto: BIG })]);
    const view = await open();
    const id = view.result.current.photos[0]!.id;
    act(() =>
      view.result.current.photoActions.patch(id, { x: 0.3, y: 0.2, w: 0.4 })
    );
    await waitFor(() => expect(view.result.current.dirty).toBe(true));
    leave();
    await waitFor(() => expect(mocks.drafts.has('view:12:91')).toBe(true));
    expect(draft().lost).toEqual([
      { id, legacy: true, x: 0.3, y: 0.2, w: 0.4, ar: 0.8, index: 0 },
    ]);
  });

  it('T-NINK-LAY-2 이어 쓰면 옮긴 자리와 겹침 순서 그대로 살아난다', async () => {
    mocks.versions.mockResolvedValue([
      version(2, { photos: [saved('p1'), saved('p2')] }),
    ]);
    mocks.drafts.set(
      'view:12:91',
      JSON.stringify({
        base: 2,
        strokes: [],
        photos: [{ ...saved('p2'), dataUrl: null }],
        lost: [{ id: 'p1', x: 0.3, y: 0.4, w: 0.2, ar: 1, index: 1 }],
      })
    );
    const view = await open();
    await waitFor(() => expect(view.result.current.dirty).toBe(true));
    expect(view.result.current.photos.map((photo) => photo.id)).toEqual([
      'p2',
      'p1',
    ]);
    expect(view.result.current.photos[1]).toMatchObject({
      mediaId: 'm-p1',
      x: 0.3,
      y: 0.4,
      w: 0.2,
    });
  });

  it('T-NINK-LAY-3 다른 기기가 옛 배경을 바꿔 저장한 뒤 이어 써도 옛 배경이 남는다', async () => {
    mocks.versions.mockResolvedValue([version(1, { paperPhoto: BIG })]);
    const first = await open();
    act(() => first.result.current.undo());
    leave();
    await waitFor(() => expect(mocks.drafts.has('view:12:91')).toBe(true));
    first.unmount();

    const other = (await legacyPhotoToObject(
      'data:image/jpeg;base64,AAAA',
      []
    ))!;
    mocks.versions.mockResolvedValue([
      version(1, { paperPhoto: BIG }),
      version(2, {
        photos: [{ ...saved(other.id), mediaId: 'other-device' }],
        legacyPhotoMoved: true,
      }),
    ]);
    const view = renderHook(() => useNoteInk(12, 91, 'UPLOAD', true, true), {
      wrapper,
    });
    await waitFor(() => expect(view.result.current.staleDraft).toBe(true));
    act(() => view.result.current.resumeDraft());
    await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
    expect(view.result.current.photos[0]!.mediaId).toBe('other-device');
  });

  const resume = async (lost: object[], kept: string[] = ['k']) => {
    mocks.versions.mockResolvedValue([
      version(2, { photos: ['a', 'k', 'b'].map(saved) }),
    ]);
    mocks.drafts.set(
      'view:12:91',
      JSON.stringify({
        base: 2,
        strokes: [],
        photos: kept.map((id) => ({ ...saved(id), dataUrl: null })),
        lost,
      })
    );
    const view = await open();
    await waitFor(() => expect(view.result.current.dirty).toBe(true));
    return view.result.current.photos.map((photo) => photo.id);
  };

  it('T-NINK-LAY-4 자리를 안 적은 옛 초안의 잘린 사진 둘은 원래 순서로 살아난다', async () => {
    expect(await resume([{ id: 'a' }, { id: 'b' }])).toEqual(['a', 'b', 'k']);
  });

  it('T-NINK-LAY-5 서버에 없는 사진이 있으면 뒤 사진의 자리를 당긴다', async () => {
    const ids = await resume(
      [
        { id: 'gone', index: 0 },
        { id: 'a', index: 2 },
      ],
      ['k', 'b']
    );
    expect(ids).toEqual(['k', 'a', 'b']);
  });
});
