import { toast } from 'react-toastify';

import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';

const draft = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    save: vi.fn(async (key: string, raw: string) => {
      store.set(key, raw);
    }),
    clear: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: vi.fn(),
    saveVersion: vi.fn(),
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: async (key: string) => draft.store.get(key) ?? null,
  saveNoteDraft: draft.save,
  clearNoteDraft: draft.clear,
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: vi.fn(),
  dismissBottomToast: vi.fn(),
}));
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({
    uploadDrawingAsync: vi.fn().mockResolvedValue({ mediaId: 'm-1' }),
  }),
}));

const version = (versionNo: number) => ({
  id: versionNo,
  versionNo,
  handwriting: JSON.stringify({ text: '', strokes: [] }),
});
const conflict = () => {
  const error = new AxiosError('conflict');
  error.response = {
    status: 409,
    data: { code: 'UNIT_NOTE_VERSION_CONFLICT', message: '서버 문구' },
  } as never;
  return error;
};

const Harness = ({ pageId = 91 }: { pageId?: number }) => {
  const ink = useNoteInk(12, pageId, 'PEN', true, false);
  return (
    <>
      <p data-testid="stale">{String(ink.staleDraft)}</p>
      <p data-testid="strokes">{ink.strokes.map((s) => s.id).join(',')}</p>
      <button
        type="button"
        disabled={ink.locked}
        onClick={() =>
          ink.add({ id: `s${ink.strokes.length + 1}`, points: [] } as never)
        }
      >
        쓰기
      </button>
      <button
        type="button"
        disabled={ink.saving}
        onClick={ink.save}
      >
        저장
      </button>
    </>
  );
};

let view: ReturnType<typeof render>;
let client: QueryClient;
const mount = () => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const ui = (pageId?: number) => (
    <QueryClientProvider client={client}>
      <Harness pageId={pageId} />
    </QueryClientProvider>
  );
  view = render(ui());
  return (pageId: number) => view.rerender(ui(pageId));
};
const open = async () => {
  const turnTo = mount();
  const write = screen.getByRole('button', { name: '쓰기' });
  await waitFor(() => expect(write).toBeEnabled());
  fireEvent.click(write);
  return { save: screen.getByRole('button', { name: '저장' }), turnTo };
};
const stored = () =>
  [...draft.store.values()].map((raw) => JSON.parse(raw) as { base: number });
/** 화면을 닫고 다시 연다(새 캐시, 기기 초안은 그대로). */
const reopen = async () => {
  view.unmount();
  mount();
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '쓰기' })).toBeEnabled()
  );
  return screen.getByTestId('stale');
};
/** 다른 창이 2판을 저장해 첫 저장이 409 를 받고, 안내 뒤 판 번호를 새로 읽은 상태. */
const conflicted = async () => {
  vi.mocked(collaborationApi.saveVersion)
    .mockImplementationOnce(async () => {
      vi.mocked(collaborationApi.versions).mockResolvedValue([
        version(1),
        version(2),
      ] as never);
      throw conflict();
    })
    .mockResolvedValue({ id: 3, versionNo: 3 } as never);
  const opened = await open();
  await waitFor(() => expect(opened.save).toBeEnabled());
  fireEvent.click(opened.save);
  await waitFor(() =>
    expect(
      vi.mocked(collaborationApi.versions).mock.calls.length
    ).toBeGreaterThanOrEqual(3)
  );
  await waitFor(() => expect(opened.save).toBeEnabled());
  return opened;
};
const sentBase = () =>
  vi.mocked(collaborationApi.saveVersion).mock.calls.map((call) => call[4]);

describe('두 창에서 같은 노트를 저장할 때(노트 상세)', () => {
  beforeEach(() => {
    vi.mocked(collaborationApi.saveVersion).mockReset();
    vi.mocked(collaborationApi.versions).mockReset();
    vi.mocked(collaborationApi.versions).mockResolvedValue([
      version(1),
    ] as never);
    draft.save.mockClear();
    draft.clear.mockClear();
    draft.store.clear();
    vi.mocked(showBottomToast).mockClear();
  });

  it('409 면 다시 저장할 때까지 남는 안내를 띄우고, 다시 저장하면 새 판 번호로 보낸다', async () => {
    const { save } = await conflicted();
    expect(showBottomToast).toHaveBeenCalledWith(
      '다른 창에서 먼저 저장했어요. 다시 저장하면 지금 화면의 필기로 바뀌어요.',
      expect.objectContaining({ persist: true })
    );
    expect(screen.getByTestId('strokes')).toHaveTextContent('s1');
    expect(draft.clear).not.toHaveBeenCalled();
    expect(stored()).toMatchObject([{ base: 1, strokes: [{ id: 's1' }] }]);
    fireEvent.click(save);
    await waitFor(() => expect(sentBase()).toEqual([1, 2]));
  });

  it('409 → pagehide → 다시 열기 → 묻는다', async () => {
    await conflicted();
    draft.save.mockClear();
    fireEvent(window, new Event('pagehide'));
    await waitFor(() => expect(draft.save).toHaveBeenCalled());
    expect(stored()[0]!.base).toBe(1);
    view.unmount();
    mount();
    await waitFor(() =>
      expect(screen.getByTestId('stale')).toHaveTextContent('true')
    );
  });

  it('409 → 한 획 더 → 다시 열기 → 묻는다', async () => {
    await conflicted();
    draft.save.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '쓰기' }));
    await waitFor(() => expect(draft.save).toHaveBeenCalled(), {
      timeout: 5000,
    });
    expect(stored()[0]!.base).toBe(1);
    view.unmount();
    mount();
    await waitFor(() =>
      expect(screen.getByTestId('stale')).toHaveTextContent('true')
    );
  });

  it('409 → 다시 저장 성공 → 다시 열기 → 묻지 않는다', async () => {
    const { save } = await conflicted();
    fireEvent.click(save);
    await waitFor(() => expect(draft.store.size).toBe(0));
    vi.mocked(collaborationApi.versions).mockResolvedValue([
      version(3),
    ] as never);
    expect(await reopen()).toHaveTextContent('false');
  });

  it('저장 중에 쪽을 넘긴 뒤 409 가 오면 새 쪽에 초안을 만들지 않는다', async () => {
    let fail = () => {};
    vi.mocked(collaborationApi.saveVersion).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = () => reject(conflict());
        })
    );
    const notice = vi.spyOn(toast, 'error').mockClear();
    const { save, turnTo } = await open();
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() =>
      expect(collaborationApi.saveVersion).toHaveBeenCalled()
    );
    turnTo(92);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '쓰기' })).toBeEnabled()
    );
    fail();
    await waitFor(() => expect(notice).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect([...draft.store.keys()].filter((k) => k.includes('92'))).toEqual([]);
  });

  it('저장 중에 쪽을 넘긴 뒤 409 면 앞 쪽이라고 알리고 그 쪽의 옛 판 목록을 버린다', async () => {
    let fail = () => {};
    vi.mocked(collaborationApi.saveVersion).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = () => reject(conflict());
        })
    );
    const notice = vi.spyOn(toast, 'error').mockClear();
    const { save, turnTo } = await open();
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() =>
      expect(collaborationApi.saveVersion).toHaveBeenCalled()
    );
    turnTo(92);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '쓰기' })).toBeEnabled()
    );
    const key = ['unit-note', 'page-versions', 91];
    expect(client.getQueryData(key)).toBeDefined();
    fail();
    await waitFor(() =>
      expect(notice).toHaveBeenCalledWith(
        '앞에서 보던 쪽은 다른 창에서 먼저 저장해 저장하지 못했어요. 그 쪽에서 다시 저장해 주세요.'
      )
    );
    expect(client.getQueryData(key)).toBeUndefined();
  });

  it('저장 중에 화면을 떠난 뒤 409 면 남는 안내 없이 한 번만 알리고 초안은 남긴다', async () => {
    let fail = () => {};
    vi.mocked(collaborationApi.saveVersion).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = () => reject(conflict());
        })
    );
    const notice = vi.spyOn(toast, 'error').mockClear();
    const { save } = await open();
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() =>
      expect(collaborationApi.saveVersion).toHaveBeenCalled()
    );
    view.unmount();
    draft.store.clear();
    fail();
    await waitFor(() => expect(stored()).toMatchObject([{ base: 1 }]));
    expect(showBottomToast).not.toHaveBeenCalled();
    expect(notice).toHaveBeenCalledTimes(1);
  });

  it('한 창에서 이어 저장하면 직전 저장의 판 번호를 보낸다', async () => {
    vi.mocked(collaborationApi.saveVersion)
      .mockResolvedValueOnce({ id: 2, versionNo: 2 } as never)
      .mockResolvedValueOnce({ id: 3, versionNo: 3 } as never);
    const { save } = await open();
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(save).toBeDisabled());
    await waitFor(() => expect(draft.clear).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: '쓰기' }));
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(sentBase()).toEqual([1, 2]));
  });
});
