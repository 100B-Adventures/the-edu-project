import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mocks } from './solution-note-view.mocks';
import { openStored, resetMocks } from './solution-note-view.shared';

vi.mock('@/entities/handwriting', async () =>
  (await import('./solution-note-view.mocks')).factory0()
);
vi.mock('@/shared/api', async () =>
  (await import('./solution-note-view.mocks')).factory1()
);
vi.mock('next/navigation', async () =>
  (await import('./solution-note-view.mocks')).factory2()
);
vi.mock('@/features/open-challenge/hooks/use-open-challenge', async () =>
  (await import('./solution-note-view.mocks')).factory3()
);
vi.mock('@/shared/components/drawing', async (importOriginal) =>
  (await import('./solution-note-view.mocks')).factory4(importOriginal)
);
vi.mock('@/shared/components/drawing/model/drawing-storage', async () =>
  (await import('./solution-note-view.mocks')).factory5()
);

type Handler = (() => void) | null;

/** 첫 읽기만 오류로 끝나고 다음부터는 저장 안 한 사진 초안을 돌려주는 IndexedDB. */
const firstReadFails = () => {
  const remove = vi.fn();
  let reads = 0;
  const draft = JSON.stringify({
    strokes: [],
    photos: [{ id: 'd1', mediaId: 'm-draft', x: 0.1, y: 0.2, w: 0.6, ar: 1 }],
  });
  vi.stubGlobal('indexedDB', {
    open: () => {
      const open = {
        onsuccess: null as Handler,
        result: {
          transaction: (_store: string, mode: string) => {
            const transaction = {
              oncomplete: null as Handler,
              onerror: null as Handler,
              abort: () => undefined,
              objectStore: () => ({
                put: () => ({}),
                delete: (key: string) => (remove(key), {}),
                get: () => ({ result: draft }),
              }),
            };
            const fail = mode === 'readonly' && ++reads === 1;
            setTimeout(() => {
              if (fail) transaction.onerror?.();
              else transaction.oncomplete?.();
            }, 0);
            return transaction;
          },
        },
      };
      setTimeout(() => open.onsuccess?.(), 0);
      return open;
    },
  });
  return remove;
};

describe('풀이노트 사진 초안 읽기 실패', () => {
  beforeEach(() => {
    resetMocks();
    mocks.padForce = null;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('T-SN-DRAFT-READ-1 거절: 이전 판 사진이 있고 첫 읽기가 실패하면, 화면을 떠나도 저장 안 한 사진 초안을 지우지 않는다', async () => {
    const remove = firstReadFails();
    await openStored({
      paperPhoto: null,
      photos: [{ id: 'p1', mediaId: 'm-9', x: 0.1, y: 0.2, w: 0.6, ar: 0.75 }],
    });
    // 화면 뒤에 붙는 읽기가 있다면 끝날 시간
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    expect(screen.getByTestId('pad-replace')).toBeTruthy();
    expect(remove).not.toHaveBeenCalled();
  });
});
