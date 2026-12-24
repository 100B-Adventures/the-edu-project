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
});
