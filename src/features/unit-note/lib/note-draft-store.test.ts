import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  clearNoteDraft,
  loadNoteDraft,
  saveNoteDraft,
} from './note-draft-store';

type Handler = (() => void) | null;

/** 연결은 열리지만 모든 트랜잭션이 abort 되는 IndexedDB(용량 초과 등). */
const abortingIndexedDb = () => ({
  open: () => {
    const request = {
      onsuccess: null as Handler,
      result: {
        transaction: () => {
          const transaction = {
            onabort: null as Handler,
            objectStore: () => ({
              put: () => undefined,
              delete: () => undefined,
              get: () => ({}),
            }),
          };
          setTimeout(() => transaction.onabort?.(), 0);
          return transaction;
        },
      },
    };
    setTimeout(() => request.onsuccess?.(), 0);
    return request;
  },
});

describe('기기 초안 저장소 실패(#919 3차 리뷰 6)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('T-DRAFT-STORE-1 abort 되면 쓰기는 거절하고, 읽기는 실패를 알리며 끝나고, 지우기는 false', async () => {
    vi.stubGlobal('indexedDB', abortingIndexedDb());
    const failed = vi.fn();
    await expect(saveNoteDraft('k', 'v')).rejects.toBeDefined();
    await expect(loadNoteDraft('k', failed)).resolves.toBeNull();
    expect(failed).toHaveBeenCalled();
    await expect(clearNoteDraft('k')).resolves.toBe(false);
  }, 2000);

  it.each([
    ['응답이 없으면', () => ({ open: () => ({}) })],
    [
      '막히면(onblocked)',
      () => ({
        open: () => {
          const request = { onblocked: null as Handler };
          setTimeout(() => request.onblocked?.(), 0);
          return request;
        },
      }),
    ],
  ])(
    'T-DRAFT-STORE-2 여는 요청이 %s 정한 시간 안에 실패로 끝난다(#919 4차 리뷰 4)',
    async (_name, fake) => {
      vi.useFakeTimers();
      vi.stubGlobal('indexedDB', fake());
      const failed = vi.fn();
      const results = Promise.all([
        saveNoteDraft('k', 'v').then(
          () => 'saved',
          () => 'rejected'
        ),
        loadNoteDraft('k', failed),
        clearNoteDraft('k'),
      ]);
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(results).resolves.toEqual(['rejected', null, false]);
      expect(failed).toHaveBeenCalled();
      vi.useRealTimers();
    },
    // 가짜 시계를 쓰므로 실제 제한 시간은 넉넉히 둔다(부하가 걸리면 2초를 넘겨 실패했다).
    15_000
  );

  it('T-DRAFT-STORE-3 열린 뒤 읽기 트랜잭션이 안 끝나면 정한 시간 안에 실패를 알리고 끝난다(제목 칸이 계속 잠기지 않게)', async () => {
    vi.useFakeTimers();
    const abort = vi.fn();
    vi.stubGlobal('indexedDB', {
      open: () => {
        const request = {
          onsuccess: null as Handler,
          result: {
            transaction: () => ({
              abort,
              objectStore: () => ({ get: () => ({}) }),
            }),
          },
        };
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
    });
    const failed = vi.fn();
    let value: string | null | undefined;
    void loadNoteDraft('k', failed).then((result) => {
      value = result;
    });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(value).toBeNull();
    expect(failed).toHaveBeenCalled();
    expect(abort).toHaveBeenCalled();
    vi.useRealTimers();
  }, 15_000);
});
