import { toast } from 'react-toastify';

import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useNoteInk } from './note-ink';

const draft = vi.hoisted(() => ({
  save: vi.fn().mockResolvedValue(undefined),
  clear: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    versions: vi.fn(),
    saveVersion: vi.fn(),
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  loadNoteDraft: async () => null,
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

const Harness = () => {
  const ink = useNoteInk(12, 91, 'PEN', true, false);
  return (
    <>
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

const open = async () => {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <Harness />
    </QueryClientProvider>
  );
  const write = screen.getByRole('button', { name: '쓰기' });
  await waitFor(() => expect(write).toBeEnabled());
  fireEvent.click(write);
  return screen.getByRole('button', { name: '저장' });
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
  });

  it('409 면 안내하고 획·초안을 남기며, 다시 저장하면 새 판 번호로 보낸다', async () => {
    const notice = vi.spyOn(toast, 'error').mockClear();
    vi.mocked(collaborationApi.saveVersion)
      .mockImplementationOnce(async () => {
        vi.mocked(collaborationApi.versions).mockResolvedValue([
          version(1),
          version(2),
        ] as never);
        throw conflict();
      })
      .mockResolvedValue({ id: 3, versionNo: 3 } as never);
    const save = await open();
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() =>
      expect(notice).toHaveBeenCalledWith(
        '다른 곳에서 먼저 저장했어요. 쓴 필기는 남겨둘 테니 다시 저장해 주세요.'
      )
    );
    await waitFor(() => expect(save).toBeEnabled());
    expect(screen.getByTestId('strokes')).toHaveTextContent('s1');
    expect(draft.clear).not.toHaveBeenCalled();
    expect(JSON.parse(draft.save.mock.calls[0]![1])).toMatchObject({
      base: 1,
      strokes: [{ id: 's1' }],
    });

    fireEvent.click(save);
    await waitFor(() => expect(sentBase()).toEqual([1, 2]));
  });

  it('한 창에서 이어 저장하면 직전 저장의 판 번호를 보낸다', async () => {
    vi.mocked(collaborationApi.saveVersion)
      .mockResolvedValueOnce({ id: 2, versionNo: 2 } as never)
      .mockResolvedValueOnce({ id: 3, versionNo: 3 } as never);
    const save = await open();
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
