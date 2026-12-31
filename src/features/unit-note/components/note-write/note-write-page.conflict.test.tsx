import { toast } from 'react-toastify';

import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

const store = vi.hoisted(() => new Map<string, string>());
const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  versions: vi.fn(),
  saveDraft: vi.fn(async (key: string, raw: string) => {
    store.set(key, raw);
  }),
  clearDraft: vi.fn(async (key: string) => {
    store.delete(key);
  }),
  toast: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.replace, replace: mocks.replace }),
}));
vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
  dismissBottomToast: vi.fn(),
}));
vi.mock(
  '@/features/unit-note/components/odokgong/note-view-floating',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/components/odokgong/note-view-floating')
    >()),
    NoteFloatingTools: () => null,
  })
);
vi.mock('@/features/schedule/api/schedule-api', () => ({
  scheduleApi: { createActivitySession: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    saveVersion: mocks.saveVersion,
    versions: mocks.versions,
    photoUrls: vi.fn().mockResolvedValue({ urls: {} }),
    pins: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: mocks.saveDraft,
  loadNoteDraft: async (key: string) => store.get(key) ?? null,
  clearNoteDraft: mocks.clearDraft,
}));
vi.mock(
  '@/features/unit-note/hooks/use-unit-note-query',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/hooks/use-unit-note-query')
    >()),
    useUnitNoteDetailQuery: () => ({
      data: {
        detail: {
          pages: [{ pageId: 91 }],
          teachingLayers: [],
          relatedProblems: [],
        },
      },
    }),
  })
);
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({
    uploadDrawingAsync: vi.fn().mockResolvedValue({ mediaId: 'm-1' }),
  }),
  SolutionDrawingPad: ({
    onStrokesChange,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
  }) => (
    <button
      type="button"
      onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
    >
      시험 획 추가
    </button>
  ),
}));

const version = (versionNo: number) => ({
  id: versionNo,
  versionNo,
  handwriting: null,
});
const page = () =>
  renderWithProviders(
    <NoteWritePage
      nodeId={12}
      pageId={91}
    />
  );
const stored = () =>
  [...store.values()].map((raw) => JSON.parse(raw) as { base: number });

/** 다른 창이 2판을 저장해 첫 저장이 409 를 받고, 판 번호를 새로 읽은 상태. */
const conflicted = async () => {
  const error = new AxiosError('conflict');
  error.response = {
    status: 409,
    data: { code: 'UNIT_NOTE_VERSION_CONFLICT', message: '서버 문구' },
  } as never;
  mocks.versions.mockResolvedValue([version(1)]);
  mocks.saveVersion
    .mockImplementationOnce(async () => {
      mocks.versions.mockResolvedValue([version(1), version(2)]);
      throw error;
    })
    .mockResolvedValue({ id: 3, versionNo: 3 });
  const user = userEvent.setup();
  const view = page();
  await user.click(await screen.findByRole('button', { name: '시험 획 추가' }));
  await user.click(screen.getByRole('button', { name: '저장' }));
  await waitFor(() => expect(mocks.versions).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(store.size).toBe(1));
  return { user, view };
};
/** 화면을 닫고 다시 열어 '이어 쓰기' 안내를 돌려준다. */
const reopenNotice = async (view: ReturnType<typeof page>) => {
  view.unmount();
  page();
  return screen.findByTestId('note-draft-resume');
};

describe('두 창에서 같은 노트를 저장할 때(노트 쓰기)', () => {
  beforeEach(() => {
    store.clear();
    Object.values(mocks).forEach((mock) => mock.mockClear());
    mocks.saveVersion.mockReset();
  });

  it('409 면 화면에 남아 다시 저장할 때까지 남는 안내를 띄우고, 다시 저장하면 새 판 번호로 보낸다', async () => {
    const { user } = await conflicted();
    expect(mocks.toast).toHaveBeenCalledWith(
      '다른 창에서 먼저 저장했어요. 다시 저장하면 지금 화면의 글과 필기로 바뀌어요.',
      expect.objectContaining({ persist: true, aboveTools: true })
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(mocks.clearDraft).not.toHaveBeenCalled();
    expect(stored()).toMatchObject([{ strokes: [{ id: 'stroke-1' }] }]);
    await user.click(screen.getByRole('button', { name: /저장/ }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(2));
    expect(mocks.saveVersion.mock.calls.map((call) => call[4])).toEqual([1, 2]);
  });

  it('409 → pagehide → 다시 열기 → 묻는다', async () => {
    const { view } = await conflicted();
    fireEvent(window, new Event('pagehide'));
    const notice = await reopenNotice(view);
    expect(stored()[0]!.base).toBe(1);
    expect(notice).toHaveTextContent('새로 저장한 노트가 있어요');
  });

  it('409 → 한 획 더 → 다시 열기 → 묻는다', async () => {
    const { user, view } = await conflicted();
    mocks.saveDraft.mockClear();
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalled(), {
      timeout: 5000,
    });
    const notice = await reopenNotice(view);
    expect(stored()[0]!.base).toBe(1);
    expect(notice).toHaveTextContent('새로 저장한 노트가 있어요');
  });

  it('409 → 다시 저장 성공 → 다시 열기 → 묻지 않는다', async () => {
    const { user, view } = await conflicted();
    await user.click(screen.getByRole('button', { name: /저장/ }));
    await waitFor(() => expect(store.size).toBe(0));
    mocks.versions.mockResolvedValue([version(3)]);
    view.unmount();
    page();
    await screen.findByRole('button', { name: '시험 획 추가' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByTestId('note-draft-resume')).toBeNull();
  });

  it('저장 중에 화면을 떠난 뒤 409 면 남는 안내 없이 한 번만 알리고 초안은 남긴다', async () => {
    const error = new AxiosError('conflict');
    error.response = {
      status: 409,
      data: { code: 'UNIT_NOTE_VERSION_CONFLICT', message: '서버 문구' },
    } as never;
    let fail = () => {};
    mocks.versions.mockResolvedValue([version(1)]);
    mocks.saveVersion.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = () => reject(error);
        })
    );
    const notice = vi.spyOn(toast, 'error').mockClear();
    const user = userEvent.setup();
    const view = page();
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    view.unmount();
    store.clear();
    mocks.toast.mockClear();
    fail();
    await waitFor(() => expect(stored()).toMatchObject([{ base: 1 }]));
    expect(mocks.toast).not.toHaveBeenCalled();
    expect(notice).toHaveBeenCalledTimes(1);
  });
});
