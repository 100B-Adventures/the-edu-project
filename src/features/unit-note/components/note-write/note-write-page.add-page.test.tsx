import { renderWithProviders } from '@/tests/utils';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  upload: vi.fn(),
  append: vi.fn(),
  versions: vi.fn().mockResolvedValue([]),
  push: vi.fn(),
  loadDraft: vi.fn().mockResolvedValue(null),
  clearDraft: vi.fn().mockResolvedValue(undefined),
  rename: vi.fn().mockResolvedValue(undefined),
  toast: vi.fn(),
  uploadPhoto: vi.fn(),
  legacy: vi.fn(),
  detail: vi.fn(() => ({ data: undefined as unknown })),
  updatePage: vi.fn(),
  saveDraft: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/features/unit-note/lib/ink-draft', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/unit-note/lib/ink-draft')
  >()),
  legacyPhotoToObject: mocks.legacy,
}));

vi.mock(
  '@/shared/components/drawing/model/upload-ink-photo',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/shared/components/drawing/model/upload-ink-photo')
    >()),
    uploadInkPhoto: mocks.uploadPhoto,
  })
);

vi.mock('@/shared/components/ui/bottom-toast', () => ({
  showBottomToast: mocks.toast,
  dismissBottomToast: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.push }),
}));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: (props: Record<string, number>) => (
    <div data-testid="concept-note-comment-props">{JSON.stringify(props)}</div>
  ),
}));

// 떠 있는 자료·이어진 개념 창은 노트 상세와 같은 부품이다(자체 시험 따로). 여기서는 버튼 둘 자리만 보인다.
vi.mock(
  '@/features/unit-note/components/odokgong/note-view-floating',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/components/odokgong/note-view-floating')
    >()),
    NoteFloatingTools: () => (
      <div data-testid="note-floating-stub">
        <button type="button">자료</button>
        <button type="button">이어진 개념</button>
      </div>
    ),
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
    pins: vi.fn().mockResolvedValue([
      {
        id: 1,
        versionNo: 1,
        x: 0.2,
        y: 0.3,
        body: '식을 한 줄 더',
        status: 'OPEN',
        authorKind: 'TEACHER',
        createdAt: '2026-12-11T10:00:00',
        author: null,
      },
    ]),
  },
}));

vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: mocks.saveDraft,
  loadNoteDraft: mocks.loadDraft,
  clearNoteDraft: mocks.clearDraft,
}));

vi.mock(
  '@/features/unit-note/hooks/use-unit-note-query',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/features/unit-note/hooks/use-unit-note-query')
    >()),
    useAppendUnitNotePages: () => ({ mutateAsync: mocks.append }),
    useUnitNoteDetailQuery: () => mocks.detail(),
    useRenameUnitNote: () => ({
      mutate: mocks.rename,
      mutateAsync: mocks.rename,
    }),
  })
);

vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({ uploadDrawingAsync: mocks.upload }),
  usePadControls: () => ({
    tool: 'pen',
    setTool: vi.fn(),
    canUndo: false,
    undo: vi.fn(),
    color: '#1d1f23',
    size: 2,
    setColor: vi.fn(),
    setSize: vi.fn(),
  }),
  SolutionDrawingPad: ({
    onStrokesChange,
    initialStrokes,
    store,
    persistKey,
    resetVersion,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
    initialStrokes?: Array<{ id: string }>;
    store?: { photos: Array<{ id: string; src?: string }> };
    persistKey?: string;
    resetVersion?: number;
  }) => (
    <>
      {(store?.photos ?? []).map((photo) => (
        <span
          key={photo.id}
          data-testid="pad-paper-photo"
        >
          {photo.src}
        </span>
      ))}
      <p
        data-testid="pad-persist"
        data-key={persistKey ?? 'none'}
        data-reset={resetVersion ?? 0}
      />
      <p data-testid="initial-strokes">
        {(initialStrokes ?? []).map((stroke) => stroke.id).join(',')}
      </p>
      <button
        type="button"
        onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
      >
        시험 획 추가
      </button>
    </>
  ),
}));

vi.mock('@/entities/unit-note', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/entities/unit-note')>();
  return {
    ...real,
    repository: { ...real.repository, updatePage: mocks.updatePage },
  };
});

const detailWith = (ids: number[]) => ({
  data: {
    detail: {
      pages: ids.map((pageId) => ({ pageId })),
      teachingLayers: [],
      relatedProblems: [],
    },
  },
});
const appended = (ids: number[]) => ({
  detail: { pages: ids.map((pageId) => ({ pageId })) },
});
const ids = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const toasted = (part: string) =>
  expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining(part));

beforeEach(() => {
  for (const fn of [mocks.append, mocks.upload, mocks.clearDraft, mocks.toast])
    fn.mockClear();
  mocks.saveDraft.mockClear();
  mocks.push.mockClear();
  mocks.saveVersion.mockClear();
  mocks.updatePage.mockReset();
  mocks.updatePage.mockResolvedValue(appended([]));
  mocks.upload.mockResolvedValue({ mediaId: 'media-blank' });
  mocks.append.mockReset();
  mocks.append.mockResolvedValue(appended([140]));
  mocks.versions.mockResolvedValue([
    { id: 930200, versionNo: 1, handwriting: '{"strokes":[]}' },
  ]);
  mocks.saveVersion.mockReset();
  mocks.saveVersion.mockResolvedValue({ id: 7, versionNo: 3 });
  mocks.loadDraft.mockReset();
  mocks.loadDraft.mockResolvedValue(null);
  mocks.legacy.mockReset();
  mocks.detail.mockImplementation(() => ({ data: undefined }));
});

const draftOf = (extra: object) =>
  JSON.stringify({ text: '지난 초안', strokes: [], ...extra });
/** 초안 키 '12:new' 에만 초안이 있다. */
const withDraft = (raw: string) =>
  mocks.loadDraft.mockImplementation((key: string) =>
    Promise.resolve(key === '12:new' ? raw : null)
  );
const expectNothingLost = () => {
  expect(mocks.append).not.toHaveBeenCalled();
  expect(mocks.clearDraft).not.toHaveBeenCalledWith('12:new');
};

describe('쪽 추가와 확인하지 않은 초안(#919 재리뷰 1)', () => {
  it('T-NWR-ADD-R1 이어 쓰기 안내가 떠 있으면 두 입구 모두 쪽을 넣지 않고 초안을 지우지 않는다', async () => {
    withDraft(draftOf({}));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-draft-resume');
    await user.click(screen.getByTestId('note-add-after'));
    toasted('초안');
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    expectNothingLost();
  });

  it('T-NWR-ADD-R2 초안 사진 복구에 실패한 뒤에도 쪽을 넣지 않고 초안을 지우지 않는다', async () => {
    withDraft(draftOf({ photo: { dataUrl: 'data:image/jpeg;base64,QUJD' } }));
    mocks.legacy.mockResolvedValue(null);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    await waitFor(() => toasted('초안은 그대로'));
    await user.click(screen.getByTestId('note-add-after'));
    toasted('초안 사진');
    expectNothingLost();
  });

  it('T-NWR-ADD-R4 안내에 답하지 않고 새로 써서 저장해도 지난 초안을 지우거나 덮지 않는다', async () => {
    withDraft(draftOf({}));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-draft-resume');
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await act(() => new Promise((done) => setTimeout(done, 1100)));
    expect(mocks.saveDraft).toHaveBeenCalled();
    expect(mocks.saveDraft).not.toHaveBeenCalledWith(
      '12:new',
      expect.anything()
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.clearDraft).not.toHaveBeenCalledWith('12:new');
  });

  it('T-NWR-ADD-R5 답하기 전에 새로 쓴 것은 지난 초안을 이어 쓰고 저장해도 남는다', async () => {
    withDraft(draftOf({ strokes: [{ id: 'old', points: [] }] }));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-draft-resume');
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await act(() => new Promise((done) => setTimeout(done, 1100)));
    await user.click(screen.getByRole('button', { name: '이어 쓰기' }));
    await waitFor(() =>
      expect(screen.queryByTestId('note-draft-resume')).toBeNull()
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.clearDraft).not.toHaveBeenCalledWith('12:new:next');
  });
});

describe('쪽을 넣는 동안의 잠금(#919 재리뷰 2)', () => {
  it('T-NWR-ADD-R3 빈 쪽을 붙이는 동안 다시 눌러도 한 벌만 생기고 저장·쪽 목록·입력이 잠긴다', async () => {
    let release: (value: unknown) => void = () => undefined;
    mocks.upload
      .mockResolvedValueOnce({ mediaId: 'media-page' })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve;
          })
      );
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('note-add-after')).toBeDisabled();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(screen.getByTestId('note-write-lock')).toHaveAttribute('inert');
    await user.click(screen.getByTestId('note-add-after'));
    await user.click(screen.getByTestId('note-page-list-toggle'));
    expect(screen.getByTestId('note-page-add-end')).toBeDisabled();
    await act(async () => release({ mediaId: 'media-blank' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.append).toHaveBeenCalledTimes(2);
  });

  it('T-NWR-ADD-FAIL 저장이 실패하면 잠금이 풀리고 쓴 내용이 남는다', async () => {
    mocks.append.mockRejectedValue(new Error('net'));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() => toasted('저장하지 못했어요'));
    await waitFor(() =>
      expect(screen.getByTestId('note-add-after')).toBeEnabled()
    );
    expect(screen.getByTestId('note-write-lock')).not.toHaveAttribute('inert');
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      '12:new',
      expect.stringContaining('stroke-1')
    );
  });
});

describe('쪽이 들어가는 자리와 50쪽 상한(#919 재리뷰 3·4)', () => {
  it('T-NWR-ADD-POS 3쪽 중 2쪽에서 누르면 바로 뒤(3쪽 자리)에 넣는다', async () => {
    mocks.detail.mockImplementation(() => detailWith([90, 91, 92]));
    mocks.append.mockResolvedValue(appended([90, 91, 92, 140]));
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() =>
      expect(mocks.updatePage).toHaveBeenCalledWith(12, 140, { position: 3 })
    );
    await waitFor(() => toasted('3쪽을 새로 넣었어요'));
  });

  it('T-NWR-ADD-COUNT 새 노트의 알림 쪽 번호는 단원의 실제 쪽 수를 따른다', async () => {
    mocks.detail.mockImplementation(() => detailWith([1, 2, 3]));
    mocks.append.mockResolvedValue(appended([1, 2, 3, 140]));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() => toasted('5쪽을 새로 넣었어요'));
  });

  it('T-NWR-ADD-LIMIT 거절: 단원이 49쪽이면 새 노트에 단추가 없고 쪽 목록도 넣지 않는다', async () => {
    mocks.detail.mockImplementation(() => detailWith(ids(49)));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    expect(screen.queryByTestId('note-add-after')).toBeNull();
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    toasted('50쪽까지');
    expect(mocks.append).not.toHaveBeenCalled();
  });

  it('T-NWR-ADD-LIMIT-2 거절: 기존 노트가 50쪽이면 단추를 그리지 않는다', async () => {
    mocks.detail.mockImplementation(() => detailWith(ids(50)));
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={2}
      />
    );
    await screen.findByRole('button', { name: '시험 획 추가' });
    expect(screen.queryByTestId('note-add-after')).toBeNull();
  });
});
