import { usePhotoDraft } from '@/features/edit-shell/model/use-photo-draft';
import { useNoteDraft } from '@/features/unit-note/components/note-write/use-note-draft';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from './note-draft-store';

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));

type Handler = (() => void) | null;

/** 읽기(get)만 마음대로 끝내는 IndexedDB. 쓰기·지우기는 성공하고 부른 기록이 남는다. */
const fakeIndexedDb = (
  read: () => 'ok' | 'error' | 'hang',
  stored = '{"strokes":[],"photos":[]}'
) => {
  const calls = { put: vi.fn(), delete: vi.fn(), abort: vi.fn() };
  vi.stubGlobal('indexedDB', {
    open: () => {
      const open = {
        onsuccess: null as Handler,
        result: {
          transaction: (_store: string, mode: string) => {
            const transaction = {
              error: null,
              oncomplete: null as Handler,
              onerror: null as Handler,
              abort: calls.abort,
              objectStore: () => ({
                put: (value: string) => (calls.put(value), {}),
                delete: (key: string) => (calls.delete(key), {}),
                get: () => ({ result: stored }),
              }),
            };
            const outcome = mode === 'readonly' ? read() : 'ok';
            if (outcome !== 'hang')
              setTimeout(() => {
                if (outcome === 'ok') transaction.oncomplete?.();
                else transaction.onerror?.();
              }, 0);
            return transaction;
          },
        },
      };
      setTimeout(() => open.onsuccess?.(), 0);
      return open;
    },
  });
  return calls;
};

const tick = (ms = 10_000) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe('못 읽은 초안 칸은 덮지도 지우지도 않는다', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('T-DRAFT-UNREAD-1 열린 뒤 읽기가 안 끝나면 정한 시간 안에 실패를 알리고 끝난다', async () => {
    const calls = fakeIndexedDb(() => 'hang');
    const failed = vi.fn();
    let value: string | null | undefined;
    void loadNoteDraft('u1', failed).then((result) => {
      value = result;
    });
    await tick();
    expect(value).toBeNull();
    expect(failed).toHaveBeenCalled();
    expect(calls.abort).toHaveBeenCalled();
  });

  it('T-DRAFT-UNREAD-2 상한 타이머 해제: 읽기가 오류로 끝난 뒤 4초가 지나도 끝난 트랜잭션에 abort 를 부르지 않는다', async () => {
    const calls = fakeIndexedDb(() => 'error');
    void loadNoteDraft('u2');
    await tick();
    expect(calls.abort).not.toHaveBeenCalled();
  });

  it('T-DRAFT-UNREAD-3 거절: 못 읽은 칸은 쓰기·지우기를 거절하고, 다시 읽는 데 성공하면 풀린다', async () => {
    let outcome: 'ok' | 'error' = 'error';
    const calls = fakeIndexedDb(() => outcome);
    void loadNoteDraft('u3');
    await tick();
    const results = Promise.all([
      saveNoteDraft('u3', 'v').then(
        () => 'saved',
        () => 'rejected'
      ),
      clearNoteDraft('u3'),
    ]);
    await tick();
    await expect(results).resolves.toEqual(['rejected', false]);
    expect(calls.put).not.toHaveBeenCalled();
    expect(calls.delete).not.toHaveBeenCalled();
    outcome = 'ok';
    void loadNoteDraft('u3');
    await tick();
    void clearNoteDraft('u3');
    await tick();
    expect(calls.delete).toHaveBeenCalledWith('u3');
  });

  it('T-DRAFT-UNREAD-4 거절: 같이 시작한 다른 읽기가 성공해도 막힘이 풀리지 않는다(풀이노트가 한 칸을 두 곳에서 읽는다)', async () => {
    const outcomes: ('ok' | 'error')[] = ['error', 'ok'];
    const calls = fakeIndexedDb(() => outcomes.shift() ?? 'ok');
    void loadNoteDraft('u4');
    void loadNoteDraft('u4');
    await tick();
    void clearNoteDraft('u4');
    await tick();
    expect(calls.delete).not.toHaveBeenCalled();
  });

  it.each(['error', 'hang'] as const)(
    'T-DRAFT-UNREAD-5 거절: 풀이 사진 초안을 못 읽으면(%s) 화면을 떠나거나 제출해도 지우지 않는다',
    async (outcome) => {
      const calls = fakeIndexedDb(() => outcome);
      const { result } = renderHook(() =>
        usePhotoDraft(`u5-${outcome}`, { photos: [], setPhotos: vi.fn() })
      );
      await tick();
      act(() => {
        window.dispatchEvent(new Event('pagehide'));
        result.current.clear();
      });
      await tick();
      expect(calls.delete).not.toHaveBeenCalled();
    }
  );

  it('T-DRAFT-UNREAD-6 alive 확인: 지난 노트의 늦은 읽기 실패는 새 노트를 "저장 불가"로 만들지 않는다', async () => {
    const outcomes: ('ok' | 'hang')[] = ['hang', 'ok'];
    fakeIndexedDb(() => outcomes.shift() ?? 'ok');
    const { result, rerender } = renderHook((key) => useNoteDraft(key), {
      initialProps: 'u6-old',
    });
    await tick(100);
    rerender('u6-new');
    await tick();
    expect(result.current.unavailable).toBe(false);
  });

  it('T-DRAFT-UNREAD-7 옛 읽기가 늦게 실패해도 그 뒤에 시작한 읽기가 성공했으면 다시 잠그지 않는다', async () => {
    const outcomes: ('ok' | 'hang')[] = ['hang', 'ok'];
    const calls = fakeIndexedDb(() => outcomes.shift() ?? 'ok');
    void loadNoteDraft('u7');
    await tick(100);
    void loadNoteDraft('u7');
    await tick();
    void saveNoteDraft('u7', 'v').catch(() => undefined);
    await tick();
    expect(calls.put).toHaveBeenCalledWith('v');
  });

  it('T-DRAFT-UNREAD-8 거절: 못 읽은 상태로 제출한 뒤에는, 제출보다 오래된 사진 초안을 되살리지 않는다', async () => {
    const outcomes: ('ok' | 'error')[] = ['error', 'ok'];
    fakeIndexedDb(
      () => outcomes.shift() ?? 'ok',
      '{"savedAt":1,"photos":[{"id":"old","mediaId":"m","x":0,"y":0,"w":1,"ar":1}]}'
    );
    const first = renderHook(() =>
      usePhotoDraft('u8', { photos: [], setPhotos: vi.fn() })
    );
    await tick();
    act(() => first.result.current.clear());
    first.unmount();
    const setPhotos = vi.fn();
    renderHook(() => usePhotoDraft('u8', { photos: [], setPhotos }));
    await tick();
    expect(setPhotos).not.toHaveBeenCalled();
  });
});
