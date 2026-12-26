import { scheduleApi } from '@/features/schedule/api/schedule-api';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { attachPhoto } from '@/tests/attach-photo';
import { renderWithProviders } from '@/tests/utils';
import {
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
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

describe('S10 실제 unit-note version caller', () => {
  it('S10-VERSION-1 저장이 성공하면 내 노트 목록으로 돌아간다(AC-85g, D-159)', async () => {
    mocks.saveVersion.mockResolvedValue({ id: 930050, versionNo: 2 });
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
    await user.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/dashboard/student/unit-notes')
    );
  });

  it('T-NWR-TITLE-BLANK 제목을 다 지우고 저장하면 저장하지 않고 안내한다', async () => {
    mocks.saveVersion.mockClear();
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
    await user.type(await unlockedTitle(), '가');
    await user.clear(screen.getByTestId('note-title-input'));
    await user.click(screen.getByRole('button', { name: '저장' }));
    expect(mocks.saveVersion).not.toHaveBeenCalled();
  });

  it('S10-REOPEN-1 다시 열면 마지막으로 저장한 판의 글과 필기를 이어서 보여 준다', async () => {
    mocks.versions.mockResolvedValueOnce([
      { id: 1, versionNo: 1, handwriting: null },
      {
        id: 2,
        versionNo: 2,
        handwriting: JSON.stringify({
          text: '두 번째 저장에 적은 설명',
          strokes: [{ id: 'saved-stroke', points: [] }],
        }),
      },
    ]);
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );

    expect(
      await screen.findByDisplayValue('두 번째 저장에 적은 설명')
    ).toBeVisible();
    expect(screen.getByTestId('initial-strokes')).toHaveTextContent(
      'saved-stroke'
    );
    expect(mocks.versions).toHaveBeenCalledWith(91);
  });

  it('S10-NWR5-1 저장하지 않고 나갔던 초안이 이 기기에 있으면 "저장하지 않은 내용이 있어요"와 이어 쓰기를 보이고, 이어 쓰면 글이 돌아온다(시안 E-NWR-5)', async () => {
    mocks.loadDraft.mockResolvedValueOnce(
      JSON.stringify({ text: '이어 쓸 초안', strokes: [] })
    );
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );

    expect(
      await screen.findByText('저장하지 않은 내용이 있어요')
    ).toBeVisible();
    // 저장본을 다 읽은 뒤에만 이어 쓸 수 있다.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '이어 쓰기' })).toBeEnabled()
    );
    await user.click(screen.getByRole('button', { name: '이어 쓰기' }));
    expect(await screen.findByDisplayValue('이어 쓸 초안')).toBeVisible();
    expect(screen.queryByTestId('note-draft-resume')).toBeNull();
  });

  it('S10-NWR5-2 초안이 없으면 이어 쓰기 제안을 그리지 않고, 내용이 있는 채 탭을 닫으려 하면 확인창을 건다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(screen.queryByTestId('note-draft-resume')).toBeNull();
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});

describe('새 개념노트 쓰기(시안 note.write, pageId 없이 열림)', () => {
  it('T-NWR-PAGES-1 머리줄 1 / 1쪽 칩을 누르면 쪽 목록이 열리고, 저장 전에도 쪽 추가를 누를 수 있다(C12 저장 조건 없음)', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    const chip = screen.getByTestId('note-page-list-toggle');
    expect(chip).toHaveTextContent('1 / 1쪽');
    expect(screen.queryByTestId('note-page-list')).toBeNull();
    await user.click(chip);
    expect(screen.getByTestId('note-page-list')).toBeInTheDocument();
    expect(screen.getByTestId('note-page-add-end')).toBeEnabled();
    expect(screen.getByTestId('note-page-hint')).toHaveTextContent(
      '쪽을 추가하면 이 노트가 만들어져요'
    );
  });

  it('T-NWR-PAGES-2 저장 전 쪽 추가를 누르면 노트를 만들고(1쪽) 빈 쪽 1개를 더 붙인 뒤 노트 상세로 간다', async () => {
    mocks.upload.mockClear();
    mocks.append.mockClear();
    mocks.upload.mockResolvedValue({ mediaId: 'media-blank' });
    mocks.append.mockResolvedValue({
      detail: { pages: [{ pageId: 91 }, { pageId: 140 }] },
    });
    mocks.versions.mockResolvedValue([
      { id: 930200, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    // 종이 아래 '이 쪽 뒤에 새 쪽'(시안 note-view .pgadd, 정의서 note.write C12). 쪽 목록을 열지 않고 누른다.
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() => expect(mocks.append).toHaveBeenCalledTimes(2));
    expect(mocks.append.mock.calls[0]?.[0].pages).toHaveLength(1);
    expect(mocks.append.mock.calls[1]?.[0].pages).toHaveLength(1);
  });

  it('T-NWR-PAGES-3 쪽 추가로 만든 노트에도 저장 단추와 같은 후처리(수업 반영 연결·AI 대기 표시·활동 기록)가 불린다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-blank' });
    mocks.append.mockClear();
    mocks.append.mockResolvedValue({
      detail: { pages: [{ pageId: 91 }, { pageId: 140 }] },
    });
    mocks.versions.mockResolvedValue([
      { id: 930200, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    const addReference = vi.fn().mockResolvedValue(undefined);
    (collaborationApi as unknown as { addReference: unknown }).addReference =
      addReference;
    vi.mocked(scheduleApi.createActivitySession).mockClear();
    window.sessionStorage.clear();
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        lessonRefId={77}
      />
    );
    await unlockedTitle();
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    await waitFor(() => expect(mocks.append).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(scheduleApi.createActivitySession).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'NOTE_WRITE',
          refType: 'UNIT_NOTE_VERSION',
          refId: 930200,
        })
      )
    );
    // 첫 append 응답의 가장 큰 쪽 번호(140)가 만든 쪽으로 읽힌다(이 모의 응답은 두 호출 모두 같다).
    expect(addReference).toHaveBeenCalledWith(
      140,
      expect.objectContaining({ teachingNoteId: 77 })
    );
    expect(window.sessionStorage.getItem('ai-wait:page:140')).not.toBeNull();
  });

  it('T-NWR-NEW-1 필기를 올려 이 단원에 새 쪽을 만들고(저장 호출 1건), 내 노트 목록으로 돌아간다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-new' });
    mocks.append.mockResolvedValue({
      detail: { pages: [{ pageId: 91 }, { pageId: 128 }] },
    });
    mocks.saveVersion.mockClear();
    mocks.versions.mockResolvedValue([
      { id: 930099, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    expect(mocks.versions).not.toHaveBeenCalledWith(undefined);
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();

    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith('/dashboard/student/unit-notes')
    );
    // 저장 1번 = 쪽 추가 POST 1번에 필기를 같이 싣고, 뒤따르는 versions POST 는 없다.
    expect(mocks.append).toHaveBeenCalledWith({
      pages: [
        {
          source: 'PEN',
          mediaId: 'media-new',
          cover: false,
          handwriting: expect.any(String),
        },
      ],
    });
    expect(mocks.saveVersion).not.toHaveBeenCalled();
  });

  it('T-NWR-NEW-3 고친 노트 저장은 새 그림 mediaId 를 같은 versions POST 에 실어 보낸다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-edit' });
    mocks.saveVersion.mockClear();
    mocks.saveVersion.mockResolvedValue({ id: 930060, versionNo: 3 });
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
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(1));
    expect(mocks.saveVersion).toHaveBeenCalledWith(
      12,
      91,
      expect.any(String),
      'media-edit'
    );
  });

  it('T-NWR-NEW-4 거절: 새 노트 저장 뒤 다시 읽어 필기가 없으면(옛 백엔드) 이동하지 않는다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-new' });
    mocks.append.mockResolvedValue({ detail: { pages: [{ pageId: 128 }] } });
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: null },
    ]);
    mocks.push.mockClear();
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.append).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 200));
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it('T-NWR-NEW-5 확인이 실패한 뒤 다시 저장하면 쪽을 또 만들지 않고 만들어진 쪽에 versions 로 저장한다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-new' });
    mocks.append.mockClear();
    mocks.append.mockResolvedValue({ detail: { pages: [{ pageId: 128 }] } });
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: null },
    ]);
    mocks.saveVersion.mockClear();
    mocks.saveVersion.mockResolvedValue({ id: 930070, versionNo: 2 });
    mocks.push.mockClear();
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.append).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 200));
    await user.click(screen.getByRole('button', { name: '다시 저장' }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalledTimes(1));
    expect(mocks.append).toHaveBeenCalledTimes(1);
    expect(mocks.saveVersion).toHaveBeenCalledWith(
      12,
      128,
      expect.any(String),
      'media-new'
    );
  });

  it('T-NWR-NEW-2 거절: 필기가 없으면 글만 있어도 저장 버튼이 막혀 쪽을 만들지 않는다', async () => {
    mocks.append.mockClear();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    // 시안 note.write: 새 노트에는 글 입력칸이 없고 필기만 있다.
    expect(await screen.findByRole('button', { name: '저장' })).toBeDisabled();
    expect(
      screen.queryByPlaceholderText('필기에 덧붙일 설명이 있으면 적어보세요')
    ).toBeNull();
    expect(screen.getByTestId('edit-tool-pen')).toBeVisible();
    expect(screen.getByRole('button', { name: '지우개' })).toBeVisible();
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeVisible();
    expect(screen.getByTestId('edit-photo-button')).toBeVisible();
    expect(mocks.append).not.toHaveBeenCalled();
  });
});

const savedDetail = (pageIds: number[]) => ({
  data: {
    detail: {
      pages: pageIds.map((id) => ({ pageId: id })),
      teachingLayers: [],
    },
  },
});

describe('기존 노트에서 쪽 추가(T-NWR-PAGES-4·5, 통합 검수 2번)', () => {
  beforeEach(() => {
    mocks.detail.mockImplementation(() => savedDetail([90, 91, 92]));
    mocks.saveVersion.mockReset();
    mocks.saveVersion.mockResolvedValue({ id: 7, versionNo: 3 });
    mocks.upload.mockReset();
    mocks.upload.mockResolvedValue({ mediaId: 'media-blank' });
    mocks.append.mockReset();
    mocks.append.mockResolvedValue({ detail: { pages: [] } });
    mocks.toast.mockClear();
    mocks.versions.mockResolvedValue([]);
  });
  afterEach(() => {
    mocks.detail.mockImplementation(() => ({
      data: {
        detail: {
          pages: [{ pageId: 91 }],
          teachingLayers: [],
          relatedProblems: [],
        },
      },
    }));
  });

  it('T-NWR-PAGES-4 쪽 칩과 알림이 실제 쪽 수를 쓴다(3쪽 중 2쪽을 열고 하나 더 넣으면 "4쪽")', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await unlockedTitle();
    expect(screen.getByTestId('note-page-list-toggle')).toHaveTextContent(
      '2 / 3쪽'
    );
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    await waitFor(() => expect(mocks.append).toHaveBeenCalled());
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith('4쪽을 새로 넣었어요')
    );
  });

  it('T-NWR-PAGES-5 거절: 저장된 판을 되살리는 동안에는 쪽 추가가 저장하지 않아 빈 판이 최신 판이 되지 않는다', async () => {
    mocks.versions.mockResolvedValue([
      {
        id: 4,
        versionNo: 2,
        handwriting: JSON.stringify({
          text: '본문',
          strokes: [],
          paperPhoto: 'data:image/jpeg;base64,QUJD',
        }),
      },
    ]);
    let release: (value: unknown) => void = () => undefined;
    mocks.legacy.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '저장' })).toBeDisabled()
    );
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    expect(mocks.saveVersion).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.append).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.stringContaining('불러오는 중')
    );
    release({
      id: 'l1',
      mediaId: null,
      x: 0.1,
      y: 0.1,
      w: 0.6,
      ar: 0.75,
      src: 'data:image/jpeg;base64,QUJD',
      legacy: true,
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '저장' })).toBeEnabled()
    );
  });
});

describe('저장본 조회 중·조회 실패에도 쪽 추가가 빈 판을 저장하지 않는다(T-NWR-PAGES-6·7, 재검수 MAJOR 1)', () => {
  beforeEach(() => {
    mocks.detail.mockImplementation(() => savedDetail([90, 91, 92]));
    mocks.saveVersion.mockReset();
    mocks.saveVersion.mockResolvedValue({ id: 7, versionNo: 3 });
    mocks.upload.mockReset();
    mocks.upload.mockResolvedValue({ mediaId: 'media-blank' });
    mocks.append.mockReset();
    mocks.toast.mockClear();
  });
  afterEach(() => {
    mocks.detail.mockImplementation(() => ({
      data: {
        detail: {
          pages: [{ pageId: 91 }],
          teachingLayers: [],
          relatedProblems: [],
        },
      },
    }));
    mocks.versions.mockResolvedValue([]);
  });

  it('T-NWR-PAGES-6 저장본을 읽는 중에는 쪽 추가가 저장하지 않고 저장 단추도 막혀 있다', async () => {
    // 시험들이 조회 캐시 하나를 같이 쓴다. 끝에서 풀어 주지 않으면 뒤 시험이 이 조회를 계속 기다린다.
    let release: (value: unknown[]) => void = () => undefined;
    mocks.versions.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    expect(mocks.saveVersion).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.append).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.stringContaining('불러오는 중')
    );
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    release([]);
    expect(
      await screen.findByRole('button', { name: '시험 획 추가' })
    ).toBeVisible();
  });

  it('T-NWR-PAGES-7 저장본 조회가 실패하면 쪽 추가가 저장하지 않고 다시 불러오라고 안내한다', async () => {
    mocks.versions.mockRejectedValue(new Error('x'));
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(
      await screen.findByTestId('note-write-load-failed', undefined, {
        timeout: 5000,
      })
    ).toBeVisible();
    expect(screen.queryByTestId('note-write-paper')).not.toBeNull();
    expect(screen.queryByRole('button', { name: '시험 획 추가' })).toBeNull();
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getByTestId('note-page-add-end'));
    expect(mocks.saveVersion).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.append).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.stringContaining('다 불러오지 못했어요')
    );
  });

  it('T-NWR-PAGES-8 조회가 실패했다가 다시 불러오면 저장된 사진을 되살린 뒤에만 저장이 열린다', async () => {
    mocks.versions.mockRejectedValue(new Error('x'));
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    await screen.findByTestId('note-write-load-failed', undefined, {
      timeout: 5000,
    });
    mocks.versions.mockResolvedValue([
      {
        id: 4,
        versionNo: 2,
        handwriting: JSON.stringify({
          text: '본문',
          strokes: [],
          paperPhoto: 'data:image/jpeg;base64,QUJD',
        }),
      },
    ]);
    // 읽지 못한 동안에는 설명 칸도 막힌다. 적게 두면 저장된 설명이 되살아나지 않는다.
    expect(
      screen.getByRole('textbox', { name: '필기에 덧붙일 설명' })
    ).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(await screen.findByTestId('pad-paper-photo')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '저장' })).toBeEnabled()
    );
    expect(
      screen.getByRole('textbox', { name: '필기에 덧붙일 설명' })
    ).toHaveValue('본문');
  });
});

describe('N4 처음부터 골라진 펜을 한 번 누르면 색·굵기 창이 열린다(edit-toolbar T-a~T-e)', () => {
  it('T-NWR-PEN-1 펜 한 번에 열리고 두 번째에 닫히며, 지우개를 누르면 닫힌다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    const pen = await screen.findByTestId('edit-tool-pen');
    expect(screen.queryByTestId('edit-pen-popover')).toBeNull();
    await user.click(pen);
    expect(screen.getByTestId('edit-pen-popover')).toBeVisible();
    await user.click(pen);
    expect(screen.queryByTestId('edit-pen-popover')).toBeNull();
    await user.click(pen);
    await user.click(screen.getByRole('button', { name: '지우개' }));
    expect(screen.queryByTestId('edit-pen-popover')).toBeNull();
  });

  it('T-NWR-PEN-2 창에는 색 3(검정·회색·주황)과 굵기 2(가늘게·중간)만 있다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByTestId('edit-tool-pen'));
    const popover = screen.getByTestId('edit-pen-popover');
    expect(within(popover).getAllByRole('button')).toHaveLength(5);
    for (const name of ['검정', '회색', '주황', '가늘게', '중간'])
      expect(within(popover).getByRole('button', { name })).toBeInTheDocument();
  });
});

describe('N10 종이 노트 사진 올리기는 사진 찍기 창을 연다(edit-toolbar T-h~T-j)', () => {
  it('T-NWR-PHOTO-1 사진 버튼 → 창 → 앨범에서 고르면 칸에 붙고 저장이 열리며, 저장 때 사진을 바탕으로 함께 올린다', async () => {
    mocks.upload.mockClear();
    mocks.upload.mockResolvedValue({ mediaId: 'media-photo' });
    mocks.append.mockResolvedValue({
      detail: { pages: [{ pageId: 91 }, { pageId: 140 }] },
    });
    mocks.versions.mockResolvedValue([
      { id: 930100, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    expect(await screen.findByRole('button', { name: '저장' })).toBeDisabled();
    await user.click(screen.getByTestId('edit-photo-button'));
    expect(await screen.findByTestId('photo-capture-window')).toBeVisible();
    const file = new File(['x'], 'paper.png', { type: 'image/png' });
    await user.upload(screen.getByTestId('photo-capture-album-input'), file);
    expect(await screen.findByTestId('pad-paper-photo')).toBeVisible();
    const save = screen.getByRole('button', { name: '저장' });
    expect(save).toBeEnabled();
    await user.click(save);
    await waitFor(() =>
      expect(mocks.upload).toHaveBeenCalledWith(
        expect.objectContaining({
          photos: [expect.objectContaining({ mediaId: 'media-photo' })],
        })
      )
    );
    const body = JSON.parse(
      mocks.append.mock.calls.at(-1)?.[0].pages[0].handwriting as string
    );
    expect(body.v).toBe(2);
    expect(body.photos).toHaveLength(1);
  });

  it('T-NWR-PHOTO-2 사진 창을 닫으면 창만 닫히고 사진은 붙지 않는다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByTestId('edit-photo-button'));
    await user.click(await screen.findByTestId('photo-capture-close'));
    await waitFor(() =>
      expect(screen.queryByTestId('photo-capture-window')).toBeNull()
    );
    expect(screen.queryByTestId('pad-paper-photo')).toBeNull();
  });

  it('A219 시안·user-flow 에 없는 앱 요소라 뺐다: 종이 노트 사진을 붙여도 레벨·그래프 보러 가기 링크와 사진 이름 줄이 없다(12-19 C14, 제거를 확인하는 시험)', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    await attachPhoto(
      user,
      new File(['x'], 'paper.png', { type: 'image/png' })
    );
    expect(await screen.findByTestId('pad-paper-photo')).toBeVisible();
    expect(screen.queryByTestId('note-write-level-link')).toBeNull();
    expect(screen.queryByTestId('note-paper-photo-name')).toBeNull();
  });
});

describe('N1·N2·N17 노트 쓰기는 노트 상세의 빈 노트다(D-162 ②)', () => {
  it('T-NWR-N1-1 새 노트는 필기 칸 기기 초안 열쇠를 쓰지 않아 앞 노트 필기가 되살아나지 않는다', async () => {
    renderWithProviders(<NoteWritePage nodeId={12} />);
    expect(await screen.findByTestId('pad-persist')).toHaveAttribute(
      'data-key',
      'none'
    );
    expect(screen.getByTestId('initial-strokes')).toHaveTextContent('');
  });

  it('T-NWR-N1-2 저장이 끝나면 필기 칸 비움 번호가 올라가 다음 새 노트가 빈 줄 종이로 열린다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-new' });
    mocks.append.mockResolvedValue({ detail: { pages: [{ pageId: 128 }] } });
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    expect(await screen.findByTestId('pad-persist')).toHaveAttribute(
      'data-reset',
      '0'
    );
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() =>
      expect(screen.getByTestId('pad-persist')).toHaveAttribute(
        'data-reset',
        '1'
      )
    );
  });

  it('T-NWR-N2-1 오른쪽에는 자료·이어진 개념만 있고 해설·AI 질문·문제·개념노트·참고자료 버튼은 0개다', async () => {
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-floating-stub');
    expect(screen.getByRole('button', { name: '자료' })).toBeVisible();
    expect(screen.getByRole('button', { name: '이어진 개념' })).toBeVisible();
    for (const name of [
      /해설/,
      /AI 질문/,
      /^문제/,
      /개념노트$/,
      /참고자료/,
      /조건해석/,
    ])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByTestId('edit-shell-header')).toBeNull();
  });

  it('T-NWR-N17-1 저장 뒤에도 화면에 "판 N 저장됨"을 쓰지 않는다(저장하면 내 노트로 간다)', async () => {
    mocks.saveVersion.mockResolvedValue({ id: 930050, versionNo: 2 });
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
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    expect(screen.queryByText(/판 \d+ 저장됨/)).toBeNull();
  });

  it('T-NWR-N2-2 상태 글은 "편집 중 · 자동 저장", 제목 칸은 비어 있고 자리 글이 "제목"이다', async () => {
    renderWithProviders(<NoteWritePage nodeId={12} />);
    expect(await screen.findByTestId('note-meta')).toHaveTextContent(
      '편집 중 · 자동 저장'
    );
    expect(screen.getByTestId('note-title-input')).toHaveValue('');
    expect(screen.getByPlaceholderText('제목')).toBeVisible();
  });

  it('A134·A135 종이에 전체 화면을 거치지 않고 바로 쓴다: 덮개 없음, 전체 화면은 머리 단추로만 켜고 끄며(aria-pressed), 저장은 글자 단추다', async () => {
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-write-paper');
    expect(screen.queryByTestId('note-write-open-full')).toBeNull();
    expect(screen.queryByTestId('note-full-view')).toBeNull();
    const full = screen.getByRole('button', { name: '전체 화면' });
    expect(full).toHaveAttribute('aria-pressed', 'false');
    // 종이 누름은 전체 화면을 켜지 않는다
    fireEvent.click(screen.getByTestId('note-write-paper'));
    expect(screen.getByRole('button', { name: '전체 화면' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    fireEvent.click(full);
    expect(screen.getByRole('button', { name: '전체 화면' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: '전체 화면' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(
      screen.getByTestId('note-write-paper').parentElement
    ).not.toHaveClass('pointer-events-none');
    const save = screen.getByTestId('note-save');
    expect(save).toHaveTextContent('저장');
    // 획이 하나도 없으면 저장은 아직 못 누른다(저장 규칙은 그대로)
    expect(save).toBeDisabled();
    expect(screen.queryByTestId('tutorial-chip')).toBeNull();
  });
});

describe('기기 초안 (코덱스 리뷰 데이터 손실)', () => {
  it('초안은 글·필기와 함께 제목과 종이 사진도 읽어 낸다', async () => {
    const { parseSavedHandwriting } = await import('./note-write-page');
    const parsed = parseSavedHandwriting(
      JSON.stringify({
        text: '',
        strokes: [],
        title: '지수 정리',
        photo: {
          name: 'a.png',
          type: 'image/png',
          dataUrl: 'data:image/png;base64,AA==',
        },
      })
    );
    expect(parsed?.title).toBe('지수 정리');
    expect(parsed?.photo?.name).toBe('a.png');
    // 서버 판처럼 제목·사진이 없는 JSON 도 읽힌다.
    expect(
      parseSavedHandwriting(JSON.stringify({ text: 'x', strokes: [] }))?.photo
    ).toBeNull();
  });
});

describe('저장 경로 — 데이터가 사라지는 경우 (코덱스 2회차)', () => {
  const setupNew = () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-new' });
    mocks.append.mockClear();
    mocks.saveVersion.mockClear();
    mocks.push.mockClear();
    mocks.append.mockResolvedValue({
      detail: { pages: [{ pageId: 91 }, { pageId: 128 }] },
    });
    mocks.saveVersion.mockResolvedValue({ id: 930100, versionNo: 2 });
    mocks.versions.mockResolvedValue([
      { id: 930099, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
  };

  it('T-SAVE-DIRTY-1 제목만 쓴 상태에서도 탭을 닫으려 하면 확인창을 건다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.type(await unlockedTitle(), '지수');
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('T-SAVE-DIRTY-2 아무것도 안 바꾼 새 노트는 확인창을 걸지 않는다', async () => {
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByRole('button', { name: '시험 획 추가' });
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('T-SAVE-TITLE-1 제목 바꾸기가 실패하면 저장 성공으로 치지 않고, 그대로 다시 저장하면 쪽을 또 만들지 않고 제목만 다시 보낸다', async () => {
    setupNew();
    mocks.rename.mockClear();
    mocks.rename.mockRejectedValueOnce(new Error('제목 실패'));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.type(await unlockedTitle(), '지수');
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.rename).toHaveBeenCalledTimes(1));
    expect(mocks.push).not.toHaveBeenCalled();
    // AC-85g: 실패하면 쓴 것이 남고 저장 단추 이름이 '다시 저장'이 된다.
    expect(
      await screen.findByRole('button', { name: '다시 저장' })
    ).toBeEnabled();
    await user.click(screen.getByRole('button', { name: '다시 저장' }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.rename).toHaveBeenCalledTimes(2);
    expect(mocks.append).toHaveBeenCalledTimes(1);
    expect(mocks.saveVersion).not.toHaveBeenCalled();
  });

  it('T-SAVE-TITLE-2 제목 실패 뒤 필기를 더 쓰고 다시 저장하면 그 필기는 새 판으로 저장된다(조용히 사라지지 않는다)', async () => {
    setupNew();
    mocks.rename.mockClear();
    mocks.rename.mockRejectedValueOnce(new Error('제목 실패'));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.type(await unlockedTitle(), '지수');
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.rename).toHaveBeenCalledTimes(1));
    // 실패가 화면에 반영된 뒤에 누른다(부하가 걸리면 늦게 그려져 가끔 실패했다).
    const retry = await screen.findByRole(
      'button',
      { name: '다시 저장' },
      { timeout: 5000 }
    );
    await user.type(screen.getByTestId('note-title-input'), '2');
    await user.click(retry);
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    // 쪽은 처음 한 번만 만들고, 그 뒤 고친 내용은 그 쪽의 새 판으로 저장한다.
    expect(mocks.append).toHaveBeenCalledTimes(1);
    expect(mocks.saveVersion).toHaveBeenCalledTimes(1);
    expect(mocks.saveVersion.mock.calls[0]?.[1]).toBe(128);
  });

  it('T-SAVE-RESTORE-1 이어 쓰기에서 옛 사진을 되살리는 동안 저장은 막히고, 끝나면 사진이 필기 칸에 붙는다', async () => {
    setupNew();
    let release: (value: unknown) => void = () => undefined;
    mocks.legacy.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    mocks.loadDraft.mockResolvedValueOnce(
      JSON.stringify({
        text: '',
        strokes: [{ id: 'draft-stroke', points: [] }],
        title: '지수',
        photo: {
          name: 'a.png',
          type: 'image/png',
          dataUrl: 'data:image/png;base64,AA==',
        },
      })
    );
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(screen.queryByTestId('pad-paper-photo')).toBeNull();
    release({
      id: 'l1',
      mediaId: null,
      x: 0.1,
      y: 0.1,
      w: 0.6,
      ar: 0.75,
      src: 'data:image/png;base64,AA==',
      legacy: true,
    });
    expect(await screen.findByTestId('pad-paper-photo')).toBeInTheDocument();
    expect(screen.getByDisplayValue('지수')).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '저장' })).toBeEnabled()
    );
  });

  it('T-SAVE-RESTORE-3 새 초안은 사진 개체 목록 그대로 되살린다(자리·크기·mediaId 유지)', async () => {
    setupNew();
    mocks.loadDraft.mockResolvedValueOnce(
      JSON.stringify({
        text: '',
        strokes: [{ id: 'draft-stroke', points: [] }],
        photos: [
          {
            id: 'p9',
            mediaId: 'media-9',
            x: 0.2,
            y: 0.3,
            w: 0.5,
            ar: 0.8,
            dataUrl: 'data:image/jpeg;base64,QUJD',
          },
        ],
      })
    );
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    expect(await screen.findByTestId('pad-paper-photo')).toHaveTextContent(
      'data:image/jpeg;base64,QUJD'
    );
    expect(mocks.legacy).not.toHaveBeenCalled();
  });

  it('T-SAVE-RESTORE-2 사진을 되살리지 못하면 초안 상자를 닫지 않고 그대로 둔다', async () => {
    setupNew();
    mocks.clearDraft.mockClear();
    mocks.legacy.mockRejectedValue(new Error('변환 실패'));
    mocks.loadDraft.mockResolvedValueOnce(
      JSON.stringify({
        text: '',
        strokes: [],
        title: '지수',
        photo: {
          name: 'a.png',
          type: 'image/png',
          dataUrl: 'data:image/png;base64,AA==',
        },
      })
    );
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled()
    );
    expect(screen.getByTestId('note-draft-resume')).toBeVisible();
    expect(mocks.clearDraft).not.toHaveBeenCalled();
  });

  it('T-SAVE-REFRESH-1 저장된 판에 종이 사진이 실려 있으면 먼저 되살리고, 그동안 저장은 막히며, 다시 저장하면 사진이 그대로 실린다', async () => {
    mocks.upload.mockResolvedValue({ mediaId: 'media-r' });
    mocks.saveVersion.mockClear();
    mocks.saveVersion.mockResolvedValue({ id: 5, versionNo: 3 });
    mocks.versions.mockResolvedValue([
      {
        id: 4,
        versionNo: 2,
        handwriting: JSON.stringify({
          text: '본문',
          strokes: [],
          paperPhoto: 'data:image/jpeg;base64,QUJD',
        }),
      },
    ]);
    let release: (value: unknown) => void = () => undefined;
    mocks.legacy.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    // 저장은 읽는 동안에도 막혀 있으므로, 사진 되살리기가 실제로 시작된 뒤에 막힘을 본다.
    await waitFor(() => expect(mocks.legacy).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    release({
      id: 'l1',
      mediaId: null,
      x: 0.1,
      y: 0.1,
      w: 0.6,
      ar: 0.75,
      src: 'data:image/jpeg;base64,QUJD',
      legacy: true,
    });
    expect(await screen.findByTestId('pad-paper-photo')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '저장' })).toBeEnabled()
    );
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    // 옛 판의 배경 한 장은 NOTE_PHOTO 로 올려 mediaId 를 받고 v2 로 다시 쓴다.
    const body = JSON.parse(mocks.saveVersion.mock.calls.at(-1)?.[2] as string);
    expect(body.paperPhoto).toBeUndefined();
    expect(body.photos[0].mediaId).toBe('media-photo');
    expect(mocks.upload).toHaveBeenLastCalledWith(
      expect.objectContaining({
        photos: [expect.objectContaining({ mediaId: 'media-photo' })],
      })
    );
  });

  it('T-SAVE-SHRINK-1 거절: 사진을 올리지 못하면 사진이 붙지 않고 안내하며 저장도 열리지 않는다', async () => {
    setupNew();
    const { PhotoUploadError } = await import(
      '@/shared/components/drawing/model/upload-ink-photo'
    );
    mocks.uploadPhoto.mockRejectedValue(new PhotoUploadError('size'));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await unlockedTitle();
    await user.click(await screen.findByTestId('edit-photo-button'));
    await user.upload(
      await screen.findByTestId('photo-capture-album-input'),
      new File(['x'], 'big.jpg', { type: 'image/jpeg' })
    );
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.stringContaining('사진이 너무 커요'),
        expect.anything()
      )
    );
    expect(screen.queryByTestId('pad-paper-photo')).toBeNull();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    expect(mocks.append).not.toHaveBeenCalled();
    expect(mocks.saveVersion).not.toHaveBeenCalled();
  });
});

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
