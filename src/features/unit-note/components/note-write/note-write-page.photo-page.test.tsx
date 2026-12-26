import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

beforeEach(() => {
  mocks.uploadPhoto.mockReset();
  mocks.uploadPhoto.mockResolvedValue({
    mediaId: 'media-photo',
    ar: 0.75,
    naturalWidth: 1200,
    bytes: 1000,
    src: 'blob:paper',
  });
  mocks.legacy.mockReset();
  mocks.legacy.mockResolvedValue({
    id: 'legacy-1',
    mediaId: null,
    x: 0.1,
    y: 0.1,
    w: 0.6,
    ar: 0.75,
    src: 'data:image/jpeg;base64,QUJD',
    legacy: true,
  });
});

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  upload: vi.fn(),
  append: vi.fn(),
  versions: vi.fn().mockResolvedValue([]),
  push: vi.fn(),
  loadDraft: vi.fn().mockResolvedValue(null),
  clearDraft: vi.fn().mockResolvedValue(undefined),
  saveDraft: vi.fn().mockResolvedValue(undefined),
  rename: vi.fn().mockResolvedValue(undefined),
  toast: vi.fn(),
  uploadPhoto: vi.fn(),
  legacy: vi.fn(),
  shrink: vi.fn(),
  detail: vi.fn((): unknown => ({
    data: {
      detail: {
        pages: [{ pageId: 91 }],
        teachingLayers: [],
        relatedProblems: [],
      },
    },
  })),
}));

vi.mock('@/features/unit-note/lib/draft-photo', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/features/unit-note/lib/draft-photo')
  >()),
  photoToStoredBackground: mocks.shrink,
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
    store,
    persistKey,
    resetVersion,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
    store?: Record<'photos' | 'strokes', Array<{ id: string; src?: string }>>;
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
        {(store?.strokes ?? []).map((stroke) => stroke.id).join(',')}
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

/** 초안을 다 읽기 전에는 제목 칸이 잠겨 있어, 풀린 뒤에 입력한다(잠긴 칸에 친 글자는 버려진다). */
const unlockedTitle = async () => {
  const input = await screen.findByTestId('note-title-input');
  await waitFor(() => expect(input).toBeEnabled());
  return input;
};

describe('저장본을 지키는 고치기 저장', () => {
  const edit = async () => {
    mocks.saveVersion.mockReset();
    mocks.saveVersion.mockResolvedValue({ id: 7, versionNo: 3 });
    mocks.upload.mockReset();
    mocks.upload.mockResolvedValue({ mediaId: 'media-edit' });
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await unlockedTitle();
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    return user;
  };
  afterEach(() => {
    mocks.versions.mockResolvedValue([]);
  });

  it('T-NWR-KEEP-2 거절: 저장 판을 해석하지 못하면 빈 판으로 보고 저장하지 않는다', async () => {
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: '{깨진 값' },
    ]);
    const user = await edit();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    // 까닭이 계속 보이고, 쪽 추가도 '불러오는 중'이라고 하지 않는다.
    expect(screen.getByTestId('note-write-unreadable')).toHaveTextContent(
      '해석하지 못해'
    );
    mocks.toast.mockClear();
    await user.click(screen.getByTestId('note-add-after'));
    expect(mocks.toast).not.toHaveBeenCalledWith(
      expect.stringContaining('불러오는 중')
    );
    expect(mocks.toast).toHaveBeenCalled();
  });
});

describe('어떤 쪽인지 모르면 저장하지 않는다 · 올린 사진 쪽은 노트 보기로', () => {
  const rows = (source: string) => ({
    data: {
      detail: {
        pages: [{ pageId: 91, source }],
        teachingLayers: [],
        relatedProblems: [],
      },
    },
  });
  const saved = JSON.stringify({ v: 2, text: '메모', strokes: [], photos: [] });
  const open = async () => {
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: saved },
    ]);
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await unlockedTitle();
    return screen.getByRole('button', { name: '저장' });
  };
  beforeEach(() => {
    mocks.push.mockReset();
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'on');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    mocks.detail.mockImplementation(() => rows('PEN'));
    mocks.versions.mockResolvedValue([]);
  });

  it('T-NWR-KNOWN-1 정상: 직접 쓴 쪽을 상세가 확인하면 저장 단추가 켜지고 옮기지 않는다', async () => {
    mocks.detail.mockImplementation(() => rows('PEN'));
    const button = await open();
    await waitFor(() => expect(button).toBeEnabled());
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('T-NWR-KNOWN-2 거절: 상세 읽기가 실패하면 알리고 저장을 막으며, 다시 불러오면 살아난다', async () => {
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: saved },
    ]);
    const refetch = vi.fn();
    mocks.detail.mockImplementation(() => ({
      data: undefined,
      isError: true,
      refetch,
    }));
    const user = userEvent.setup();
    const view = renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(
      await screen.findByTestId('note-write-page-unknown')
    ).toHaveTextContent('불러오지 못했어요');
    await user.click(screen.getByTestId('note-add-after'));
    expect(mocks.toast).not.toHaveBeenCalledWith(
      expect.stringContaining('불러오는 중')
    );
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(refetch).toHaveBeenCalled();
    mocks.detail.mockImplementation(() => rows('PEN'));
    view.rerender(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '저장' })).toBeEnabled()
    );
    expect(screen.queryByTestId('note-write-page-unknown')).toBeNull();
  });

  it('T-NWR-KNOWN-4 거절: 오프라인으로 조회가 멈춰 있어도 알린다', async () => {
    mocks.detail.mockImplementation(() => ({
      data: undefined,
      fetchStatus: 'paused',
    }));
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(
      await screen.findByTestId('note-write-page-unknown')
    ).toBeInTheDocument();
  });

  it('T-NWR-PHOTO-4 옮기지 못한 초안의 글이 있으면 그렇다고 알린다', async () => {
    mocks.detail.mockImplementation(() => rows('UPLOAD'));
    mocks.loadDraft.mockImplementation(async (key: string) =>
      key.startsWith('view:')
        ? null
        : JSON.stringify({ text: '쓰던 글', strokes: [], base: 1 })
    );
    mocks.toast.mockClear();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.toast).toHaveBeenCalledWith(
      '앞서 쓰던 초안의 글은 이 화면으로 옮기지 못했어요.'
    );
    mocks.loadDraft.mockResolvedValue(null);
  });

  const oldPhotoDraft = () => {
    mocks.detail.mockImplementation(() => rows('UPLOAD'));
    mocks.loadDraft.mockImplementation(async (key: string) =>
      key.startsWith('view:')
        ? null
        : JSON.stringify({
            text: '',
            strokes: [],
            base: 1,
            photo: {
              name: 'a.jpg',
              type: 'image/jpeg',
              dataUrl: 'data:image/jpeg;base64,AAAA',
            },
          })
    );
    mocks.toast.mockClear();
    mocks.saveDraft.mockClear();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ blob: async () => new Blob(['p']) }))
    );
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
  };

  it('T-NWR-PHOTO-5 옛 형식 초안의 사진은 노트 보기의 사진 개체로 옮긴다', async () => {
    mocks.shrink.mockResolvedValue('data:image/jpeg;base64,BBBB');
    mocks.legacy.mockResolvedValue({
      id: 'o1',
      mediaId: null,
      x: 0,
      y: 0,
      w: 1,
      ar: 1,
      src: 'data:image/jpeg;base64,BBBB',
      legacy: true,
    });
    oldPhotoDraft();
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    const moved = mocks.saveDraft.mock.calls.find(
      (call) => call[0] === 'view:12:91'
    );
    expect(JSON.parse(moved![1] as string).photos).toEqual([
      expect.objectContaining({ dataUrl: 'data:image/jpeg;base64,BBBB' }),
    ]);
    expect(JSON.parse(moved![1] as string).photos[0]).not.toHaveProperty(
      'legacy'
    );
    expect(JSON.parse(moved![1] as string).photos[0].id).not.toBe('o1');
    expect(mocks.toast).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    mocks.loadDraft.mockResolvedValue(null);
  });

  it('T-NWR-PHOTO-6 거절: 옛 사진을 옮길 수 없으면 다시 올려 달라고 알린다', async () => {
    mocks.shrink.mockRejectedValue(new Error('shrink'));
    oldPhotoDraft();
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.toast).toHaveBeenCalledWith(
      '앞서 고른 종이 사진은 옮기지 못했어요. 사진을 다시 올려 주세요.'
    );
    vi.unstubAllGlobals();
    mocks.loadDraft.mockResolvedValue(null);
  });

  it('T-NWR-KNOWN-3 거절: 상세에 그 쪽이 없으면 조용히 막지 않고 알린다', async () => {
    mocks.detail.mockImplementation(() => ({
      data: {
        detail: { pages: [], teachingLayers: [], relatedProblems: [] },
      },
    }));
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(
      await screen.findByTestId('note-write-page-unknown')
    ).toBeInTheDocument();
  });

  it('T-NWR-PHOTO-3 거절: 상세를 확인하기 전에는 종이에 쓸 수 없다', async () => {
    mocks.detail.mockImplementation(() => ({ data: undefined }));
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(await screen.findByTestId('note-write-paper')).toHaveAttribute(
      'inert'
    );
    expect(screen.queryByTestId('note-write-page-unknown')).toBeNull();
  });

  it('T-NWR-UP-1 올린 사진 쪽 저장은 서버가 붙이지 않을 그림을 올리지 않는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_SHELL', 'off');
    mocks.detail.mockImplementation(() => rows('UPLOAD'));
    mocks.upload.mockClear();
    mocks.saveVersion.mockClear();
    mocks.saveVersion.mockResolvedValue({ id: 930090, versionNo: 2 });
    const user = userEvent.setup();
    const button = await open();
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it.each(['UPLOAD', 'TEACHER'])(
    'T-NWR-PHOTO-1 %s 쪽은 노트 보기의 펜으로 바꿔 연다',
    async (source) => {
      mocks.detail.mockImplementation(() => rows(source));
      renderWithProviders(
        <NoteWritePage
          nodeId={12}
          pageId={91}
        />
      );
      await waitFor(() =>
        expect(mocks.push).toHaveBeenCalledWith(
          expect.stringMatching(/unit-notes\/12\?pageId=91&write=1$/)
        )
      );
    }
  );

  it('T-NWR-PHOTO-2 사진 쪽의 남은 초안은 노트 보기의 초안으로 옮겨 잃지 않는다', async () => {
    mocks.detail.mockImplementation(() => rows('UPLOAD'));
    const draft = JSON.stringify({
      text: '',
      base: 1,
      strokes: [{ id: 's1', tool: 'pen', points: [] }],
    });
    mocks.loadDraft.mockImplementation(async (key: string) =>
      key === '12:91' ? draft : null
    );
    mocks.saveDraft.mockClear();
    mocks.clearDraft.mockClear();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      'view:12:91',
      expect.stringContaining('"s1"')
    );
    expect(mocks.saveDraft).toHaveBeenCalledWith('moved:12:91', draft);
    expect(mocks.clearDraft).toHaveBeenCalledWith('12:91');
    mocks.loadDraft.mockResolvedValue(null);
  });
});
