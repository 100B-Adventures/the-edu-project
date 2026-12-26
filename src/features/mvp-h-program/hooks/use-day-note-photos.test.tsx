import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PHOTO_FULL,
  PHOTO_NOT_KEPT,
  PHOTO_NOT_REMOVED,
  PHOTO_UNREAD,
  useDayNotePhotos,
} from './use-day-note-photos';

const store = vi.hoisted(() => ({
  drafts: new Map<string, string>(),
  save: vi.fn(),
  clear: vi.fn(),
  load: vi.fn(),
  shrink: vi.fn(),
}));

vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: store.save,
  loadNoteDraft: store.load,
  clearNoteDraft: store.clear,
}));
vi.mock('@/shared/components/drawing/model/upload-ink-photo', () => ({
  shrinkInkPhoto: store.shrink,
}));

const A = 'p58-day-photos:1:22';
const photo = (name: string, text = name) =>
  new File([text], `${name}.jpg`, { type: 'image/jpeg' });

const mount = (key: string | undefined, onProblem = vi.fn()) => {
  const view = renderHook(({ k }) => useDayNotePhotos(k, onProblem), {
    initialProps: { k: key },
  });
  return { ...view, onProblem };
};
const add = (view: ReturnType<typeof mount>, ...files: File[]) =>
  act(async () => {
    for (const file of files) await view.result.current.add(file);
  });
/** 화면을 떠났다가 다시 연다. */
const reopen = async (view: ReturnType<typeof mount>, key = A) => {
  view.unmount();
  const next = mount(key);
  await act(async () => void (await next.result.current.read()));
  return next;
};
/** jsdom 의 File 은 내용을 바로 못 읽는다. 내용 길이를 다르게 줘서 순서를 본다. */
const sizes = (view: ReturnType<typeof mount>) =>
  view.result.current.photos.map((file) => file.size);

describe('58일 종이 노트 사진의 기기 보관', () => {
  beforeEach(() => {
    store.drafts.clear();
    store.save.mockReset().mockImplementation(async (key, value) => {
      store.drafts.set(key, value);
    });
    store.load
      .mockReset()
      .mockImplementation(async (key) => store.drafts.get(key) ?? null);
    store.clear.mockReset().mockImplementation(async (key) => {
      store.drafts.delete(key);
      return true;
    });
    store.shrink.mockReset().mockImplementation(async (file) => ({
      blob: file,
      width: 1,
      height: 1,
    }));
  });

  it('T-P58PH-1 새로고침 뒤에도 붙인 순서대로 되살아난다', async () => {
    const view = mount(A);
    await add(view, photo('a'), photo('b', 'bb'));
    const next = await reopen(view);
    await waitFor(() => expect(next.result.current.photos).toHaveLength(2));
    expect(sizes(next)).toEqual([1, 2]);
  });

  it('T-P58PH-2 뺀 사진은 새로고침해도 되살아나지 않는다', async () => {
    const view = mount(A);
    await add(view, photo('a'));
    await act(async () => void (await view.result.current.removeAll()));
    const next = await reopen(view);
    expect(next.result.current.photos).toHaveLength(0);
    expect(store.drafts.size).toBe(0);
  });

  it('T-P58PH-3 다른 계정·다른 일차에는 보이지 않고, 돌아오면 남아 있다', async () => {
    const view = mount(A);
    await add(view, photo('a'));
    for (const key of ['p58-day-photos:2:22', 'p58-day-photos:1:23']) {
      view.rerender({ k: key });
      await act(async () => void (await view.result.current.read()));
      expect(view.result.current.photos).toHaveLength(0);
      expect((await view.result.current.read()).files).toHaveLength(0);
    }
    view.rerender({ k: A });
    await waitFor(() => expect(view.result.current.photos).toHaveLength(1));
    expect([...store.drafts.keys()]).toEqual([A]);
  });

  it('T-P58PH-4 줄이는 중에 날이 바뀌면 사진은 붙인 날에 남는다', async () => {
    let finish = () => {};
    store.shrink.mockImplementation(
      (file) =>
        new Promise((resolve) => {
          finish = () => resolve({ blob: file, width: 1, height: 1 });
        })
    );
    const view = mount(A);
    let adding: Promise<void> = Promise.resolve();
    act(() => {
      adding = view.result.current.add(photo('a'));
    });
    await waitFor(() => expect(store.shrink).toHaveBeenCalled());
    view.rerender({ k: 'p58-day-photos:1:23' });
    await act(async () => {
      finish();
      await adding;
    });
    expect([...store.drafts.keys()]).toEqual([A]);
    expect(view.result.current.photos).toHaveLength(0);
  });

  it('T-P58PH-5 남기지 못하면 알리고 화면의 사진은 그대로 둔다', async () => {
    store.save.mockRejectedValue(new Error('QuotaExceededError'));
    const view = mount(A);
    await add(view, photo('a'));
    expect(view.onProblem).toHaveBeenCalledWith(PHOTO_NOT_KEPT);
    expect(view.result.current.photos).toHaveLength(1);
  });

  it('T-P58PH-6 용량 상한을 넘는 사진은 남기지 못했다고 알린다', async () => {
    const view = mount(A);
    await add(view, photo('big', 'x'.repeat(2_400_000)));
    expect(view.onProblem).toHaveBeenCalledWith(PHOTO_NOT_KEPT);
    expect(view.result.current.photos).toHaveLength(1);
  });

  it('T-P58PH-7 여섯 장을 넘기면 받지 않고 알린다', async () => {
    const view = mount(A);
    await add(view, ...'abcdefg'.split('').map((name) => photo(name)));
    expect(view.result.current.photos).toHaveLength(6);
    expect(view.onProblem).toHaveBeenCalledWith(PHOTO_FULL);
  });

  it('T-P58PH-8 못 읽음·못 지움은 알린다', async () => {
    store.load.mockImplementation(async (_key, onError) => {
      onError();
      return null;
    });
    store.clear.mockResolvedValue(false);
    const view = mount(A);
    await act(async () => void (await view.result.current.removeAll()));
    expect(view.onProblem).toHaveBeenCalledWith(PHOTO_UNREAD);
    expect(view.onProblem).toHaveBeenCalledWith(PHOTO_NOT_REMOVED);
  });

  it('T-P58PH-9 계정을 알기 전에 붙인 사진도 알게 되면 남긴다', async () => {
    const view = mount(undefined);
    await add(view, photo('a'));
    expect(store.drafts.size).toBe(0);
    view.rerender({ k: A });
    await waitFor(() => expect([...store.drafts.keys()]).toEqual([A]));
  });

  it('T-P58PH-11 제출하는 동안 붙인 사진은 낸 것으로 치지 않고 남긴다', async () => {
    const view = mount(A);
    await add(view, photo('a'));
    const sent = await view.result.current.read();
    await add(view, photo('b', 'bb'));
    let left = 0;
    await act(async () => void (left = await sent.removeSent()));
    expect(left).toBe(1);
    const next = await reopen(view);
    expect(sizes(next)).toEqual([2]);
  });

  it('T-P58PH-12 줄이기나 기기 쓰기가 끝나지 않아도 제출 목록은 나온다', async () => {
    vi.useFakeTimers();
    try {
      store.shrink.mockReturnValue(new Promise(() => {}));
      store.save.mockReturnValue(new Promise(() => {}));
      const view = mount(A);
      let files: File[] = [];
      await act(async () => {
        void view.result.current.add(photo('a'));
        const reading = view.result.current
          .read()
          .then((result) => (files = result.files));
        await vi.advanceTimersByTimeAsync(16_000);
        await reading;
      });
      expect(files).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('T-P58PH-13 보관소를 못 읽은 칸은 사진을 더 붙여도 덮지 않고 남기지 못했다고 알린다', async () => {
    // 저장소는 읽기가 실패한 칸의 쓰기를 거절한다(note-draft-store.unread 시험과 같은 약속).
    store.drafts.set(A, 'old');
    store.load.mockImplementation(async (_key, onError) => {
      onError();
      return null;
    });
    store.save.mockRejectedValue(new Error('draft unreadable'));
    const view = mount(A);
    await add(view, photo('a'));
    expect(store.drafts.get(A)).toBe('old');
    expect(view.onProblem).toHaveBeenCalledWith(PHOTO_NOT_KEPT);
  });
});
