import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mocks } from './solution-note-view.mocks';
import { openStored, resetMocks, savePrime } from './solution-note-view.shared';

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
const put = vi.fn();

/** 첫 읽기만 오류로 끝나고 다음부터는 저장 안 한 사진 초안을 돌려주는 IndexedDB. */
const firstReadFails = (
  draft = JSON.stringify({
    strokes: [],
    photos: [{ id: 'd1', mediaId: 'm-draft', x: 0.1, y: 0.2, w: 0.6, ar: 1 }],
  }),
  failFirst = true
) => {
  const remove = vi.fn();
  let reads = 0;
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
                put: (value: unknown) => (put(value), {}),
                delete: (key: string) => (remove(key), {}),
                get: () => ({ result: draft }),
              }),
            };
            const fail = failFirst && mode === 'readonly' && ++reads === 1;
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
    expect(await screen.findByTestId('pad-replace')).toBeTruthy();
    expect(remove).not.toHaveBeenCalled();
  });

  const onServer = (id: string) => ({
    id,
    mediaId: `m-${id}`,
    x: 0.1,
    y: 0.2,
    w: 0.6,
    ar: 1,
    // 서버에 없는 새 사진은 초안이 그림을 담는다.
    ...(id.startsWith('n') ? { dataUrl: 'data:image/png;base64,AAAA' } : {}),
  });
  /** 이전 판 2장(p1·p2)인 노트를 `ids` 가 담긴 초안과 함께 열고 저장해, 새 판에 올린 사진 id 를 돌려준다. */
  const restoreAndSave = async (ids: string[], base: number) => {
    firstReadFails(
      JSON.stringify({ strokes: [], base, photos: ids.map(onServer) }),
      false
    );
    const user = await openStored({
      paperPhoto: null,
      photos: [onServer('p1'), onServer('p2')],
    });
    savePrime();
    return user;
  };
  const uploaded = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByTestId('note-save-fix'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalled());
    return mocks.upload.mock.calls[0]![0].photos.map(
      (photo: { id: string }) => photo.id
    );
  };

  it.each([
    ['이전 판 2장 + 새 사진 1장', ['p1', 'p2', 'n1']],
    ['이전 판에서 1장을 뺀 초안', ['p2', 'n1']],
  ])(
    'T-SN-DRAFT-BASE-1 %s: 되살려 저장하면 초안의 사진이 그대로 올라간다',
    async (_name, ids) => {
      const user = await restoreAndSave(ids, 1);
      expect(await uploaded(user)).toEqual(ids);
    }
  );

  it.each([
    ['새 사진이 섞인 초안', ['p1', 'p2', 'n1']],
    ['서버 참조만 있는 초안', ['p2']],
  ])(
    'T-SN-DRAFT-BLOCKED-1 %s: 이전 판을 못 불러오면 초안을 덮지도 지우지도 않고, 다시 열어 성공하면 그대로 나온다',
    async (_name, ids) => {
      put.mockClear();
      mocks.fetchPayload.mockRejectedValueOnce(new Error('network'));
      const draft = JSON.stringify({
        strokes: [],
        base: 1,
        photos: ids.map(onServer),
      });
      const remove = firstReadFails(draft, false);
      const photos = [onServer('p1'), onServer('p2')];
      await openStored({ paperPhoto: null, photos });
      await act(() => new Promise((resolve) => setTimeout(resolve, 2300)));
      await act(async () => {
        window.dispatchEvent(new Event('pagehide'));
        await new Promise((resolve) => setTimeout(resolve, 100));
      });
      expect(screen.getByTestId('note-save-fix')).toBeDisabled();
      expect(put).not.toHaveBeenCalled();
      expect(remove).not.toHaveBeenCalled();

      cleanup();
      const user = await openStored({ paperPhoto: null, photos });
      savePrime();
      expect(await uploaded(user)).toEqual(ids);
    },
    15000
  );

  it('T-SN-DRAFT-OLD-1 판 번호가 없는 옛 형식 초안은 말없이 깔지 않고 묻는다', async () => {
    firstReadFails(
      JSON.stringify({ strokes: [], photos: [onServer('n1')] }),
      false
    );
    await openStored({ paperPhoto: null, photos: [onServer('p1')] });
    expect(await screen.findByTestId('note-draft-resume')).toBeTruthy();
  });

  it('T-SN-DRAFT-ASK-1 지금 판보다 먼저 쓴 초안은 깔지 않고 묻고, 이어 쓰면 그 사진으로 저장한다', async () => {
    const user = await restoreAndSave(['n1'], 0);
    expect(screen.getByTestId('note-draft-resume')).toBeTruthy();
    expect(screen.getByTestId('note-save-fix')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '이어 쓰기' }));
    expect(screen.queryByTestId('note-draft-resume')).toBeNull();
    expect(await uploaded(user)).toEqual(['n1']);
  });
});
