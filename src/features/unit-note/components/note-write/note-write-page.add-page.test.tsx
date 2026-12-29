import { AuthError } from '@/shared/lib/error';
import {
  SESSION_EXPIRED,
  SESSION_EXPIRED_MESSAGE,
} from '@/shared/lib/errors/session-expired';
import { renderWithProviders } from '@/tests/utils';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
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
  detail: vi.fn((): unknown => ({
    data: {
      detail: {
        pages: [{ pageId: 91 }],
        teachingLayers: [],
        relatedProblems: [],
      },
    },
  })),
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

vi.mock('@/shared/components/drawing', async (importOriginal) => {
  const { useEffect } = await import('react');
  return {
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
    SolutionDrawingPad: function Pad({
      onStrokesChange,
      store,
      persistKey,
      resetVersion,
    }: {
      onStrokesChange: (
        strokes: Array<{ id: string; points: never[] }>
      ) => void;
      store?: { photos: Array<{ id: string; src?: string }> };
      persistKey?: string;
      resetVersion?: number;
    }) {
      // 실제 필기 칸처럼 붙는 순간과 획 문서가 바뀔 때 획 목록을 알려 준다.
      const strokes = (store as { strokes?: never[] } | undefined)?.strokes;
      useEffect(() => {
        onStrokesChange(strokes ?? []);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [strokes]);
      return (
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

          <button
            type="button"
            onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
          >
            시험 획 추가
          </button>
        </>
      );
    },
  };
});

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
  store.clear();
  mocks.loadDraft.mockReset();
  mocks.loadDraft.mockImplementation((key: string) =>
    Promise.resolve(store.get(key) ?? null)
  );
  mocks.saveDraft.mockImplementation((key: string, raw: string) => {
    store.set(key, raw);
    return Promise.resolve();
  });
  mocks.clearDraft.mockImplementation((key: string) => {
    store.delete(key);
    return Promise.resolve(true);
  });
  mocks.legacy.mockReset();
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

const draftOf = (extra: object) =>
  JSON.stringify({ text: '지난 초안', strokes: [], ...extra });
/** 쓴 값을 실제로 기억하는 기기 초안 저장소. */
const store = new Map<string, string>();
const withDraft = (raw: string) => store.set('12:new', raw);
const oldDraft = draftOf({ strokes: [{ id: 'old', points: [] }] });
const autosave = () => act(() => new Promise((done) => setTimeout(done, 1100)));
const draw = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: '시험 획 추가' }));
const paper = () => screen.getByTestId('note-write-paper');
const saveButton = () => screen.getByRole('button', { name: '저장' });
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

  it('T-NWR-ADD-R4 답하지 않은 초안이 있으면 종이·제목·저장을 잠그고 저장소를 건드리지 않는다', async () => {
    withDraft(oldDraft);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-draft-resume');
    expect(paper()).toHaveAttribute('inert');
    expect(screen.getByTestId('note-title-input')).toBeDisabled();
    expect(saveButton()).toBeDisabled();
    await draw(user);
    await autosave();
    expect([...store]).toEqual([['12:new', oldDraft]]);
    expect(mocks.append).not.toHaveBeenCalled();
  });

  it('T-NWR-DRAFT-1 답하지 않고 나갔다 들어오기를 되풀이해도 초안은 한 칸이고 그대로다', async () => {
    withDraft(oldDraft);
    const user = userEvent.setup();
    for (let visit = 0; visit < 2; visit++) {
      const { unmount } = renderWithProviders(<NoteWritePage nodeId={12} />);
      await screen.findByTestId('note-draft-resume');
      await draw(user);
      await autosave();
      unmount();
    }
    expect([...store]).toEqual([['12:new', oldDraft]]);
  });

  it('T-NWR-DRAFT-2 지우고 새로 써서 이어 쓰고 저장하면 다음 진입에 옛 초안이 안 뜬다', async () => {
    withDraft(oldDraft);
    const user = userEvent.setup();
    const first = renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-draft-resume');
    await draw(user);
    await autosave();
    await user.click(screen.getByRole('button', { name: '지우기' }));
    expect(paper()).not.toHaveAttribute('inert');
    await draw(user);
    await autosave();
    first.unmount();
    const second = renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    await waitFor(() => expect(paper()).not.toHaveAttribute('inert'));
    await user.click(saveButton());
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    second.unmount();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await waitFor(() => expect(paper()).not.toHaveAttribute('inert'));
    expect(screen.queryByTestId('note-draft-resume')).toBeNull();
    expect([...store]).toEqual([]);
  });

  it('T-NWR-DRAFT-RETRY 사진 복구에 실패하면 잠근 채 다시 시도·지우기를 주고, 지우기를 눌러야 지운다', async () => {
    withDraft(draftOf({ photo: { dataUrl: 'data:image/jpeg;base64,QUJD' } }));
    mocks.legacy.mockResolvedValue(null);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    await screen.findByRole('button', { name: '다시 시도' });
    expect(paper()).toHaveAttribute('inert');
    expect(saveButton()).toBeDisabled();
    expect(store.has('12:new')).toBe(true);
    await user.click(screen.getByRole('button', { name: '지우기' }));
    expect(paper()).not.toHaveAttribute('inert');
    expect(store.size).toBe(0);
  });

  it('T-NWR-DRAFT-7 사진만 담긴 초안도 안내를 띄우고 쪽 추가가 지우지 않는다', async () => {
    withDraft(
      JSON.stringify({ text: '', strokes: [], photos: [{ id: 'p1' }] })
    );
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await screen.findByTestId('note-draft-resume');
    await user.click(screen.getByTestId('note-add-after'));
    expectNothingLost();
  });

  it('T-NWR-DRAFT-6 초안을 읽지 못하면 알리고 쓰기를 열되, 못 읽은 초안 칸은 덮거나 지우지 않는다', async () => {
    mocks.loadDraft.mockImplementation((_key: string, onError?: () => void) => {
      onError?.();
      return Promise.resolve(null);
    });
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await waitFor(() => toasted('초안을 읽지 못했어요'));
    await draw(user);
    await autosave();
    await user.click(saveButton());
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    expect(mocks.clearDraft).not.toHaveBeenCalled();
  });
});

describe('기존 쪽의 둘째 초안 칸(#919 3차 브라우저 확인)', () => {
  it('T-NWR-PAD-1 저장본이 있는 쪽은 열기만 해서는 초안이 안 생기고, 저장하면 저장본 획이 그대로 실린다', async () => {
    mocks.versions.mockResolvedValue([
      {
        id: 930200,
        versionNo: 1,
        handwriting: '{"text":"메모","strokes":[{"id":"srv-1","points":[]}]}',
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    expect(await screen.findByTestId('pad-persist')).toHaveAttribute(
      'data-key',
      'none'
    );
    await autosave();
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    await user.click(saveButton());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    expect(mocks.saveVersion.mock.calls[0]?.[2]).toContain('srv-1');
  });
});

describe('잠금 중의 복구 단추(#919 4차 리뷰 1)', () => {
  it('T-NWR-LOCK-1 초안이 남은 쪽에서 저장본 읽기가 실패해도 다시 불러오기·이어 쓰기·지우기는 잠기지 않는다', async () => {
    store.set('12:91', oldDraft);
    mocks.versions.mockRejectedValue(new Error('net'));
    const user = userEvent.setup();
    renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
    const retry = await screen.findByRole(
      'button',
      { name: '다시 불러오기' },
      { timeout: 4000 }
    );
    await screen.findByTestId('note-draft-resume');
    for (const button of [
      retry,
      screen.getByRole('button', { name: '이어 쓰기' }),
      screen.getByRole('button', { name: '지우기' }),
    ])
      expect(button.closest('[inert]')).toBeNull();
    mocks.versions.mockResolvedValue([
      { id: 1, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    await user.click(retry);
    const resume = screen.getByRole('button', { name: '이어 쓰기' });
    await waitFor(() => expect(resume).toBeEnabled());
    expect(paper()).toHaveAttribute('inert');
    await user.click(resume);
    await waitFor(() => expect(paper()).not.toHaveAttribute('inert'));
  });
});

describe('기존 쪽의 노트 제목(#919 4차 리뷰 2)', () => {
  const titled = () =>
    mocks.detail.mockImplementation(() => {
      const value = detailWith([90, 91, 92]);
      return {
        data: { detail: { ...value.data.detail, title: '극한 정리' } },
      };
    });
  const open91 = () => {
    mocks.rename.mockClear();
    mocks.versions.mockResolvedValue([
      {
        id: 1,
        versionNo: 1,
        handwriting: '{"text":"메모","strokes":[]}',
      },
    ]);
    return renderWithProviders(
      <NoteWritePage
        nodeId={12}
        pageId={91}
      />
    );
  };
  const title = () => screen.getByTestId('note-title-input');

  it('T-NWR-TITLE-1 저장된 제목이 보이고, 열기만 해서는 초안이 없고, 안 바꾸면 이름 바꾸기를 보내지 않는다', async () => {
    titled();
    const user = userEvent.setup();
    open91();
    await waitFor(() => expect(title()).toHaveValue('극한 정리'));
    await autosave();
    expect(mocks.saveDraft).not.toHaveBeenCalled();
    await draw(user);
    await autosave();
    // 손대지 않은 제목은 초안에 담지 않는다(나중에 이어 써도 그때의 저장 제목이 선다).
    expect(JSON.parse(store.get('12:91') ?? '{}').title).toBe('');
    await user.click(saveButton());
    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    expect(mocks.rename).not.toHaveBeenCalled();
  });

  it('T-NWR-TITLE-2 이어 쓰면 초안 제목이 이기고 저장할 때 그 제목으로 바꾼다', async () => {
    titled();
    store.set('12:91', draftOf({ title: '초안 제목' }));
    const user = userEvent.setup();
    open91();
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    await waitFor(() => expect(title()).toHaveValue('초안 제목'));
    await user.click(saveButton());
    await waitFor(() => expect(mocks.rename).toHaveBeenCalledWith('초안 제목'));
  });

  it('T-NWR-TITLE-3 제목이 없는 초안을 이어 쓰면 저장된 제목이 남는다', async () => {
    titled();
    store.set('12:91', draftOf({}));
    const user = userEvent.setup();
    open91();
    await user.click(await screen.findByRole('button', { name: '이어 쓰기' }));
    await waitFor(() =>
      expect(screen.queryByTestId('note-draft-resume')).toBeNull()
    );
    expect(title()).toHaveValue('극한 정리');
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
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.stringContaining('저장하지 못했어요'),
        { aboveTools: true }
      )
    );
    await waitFor(() =>
      expect(screen.getByTestId('note-add-after')).toBeEnabled()
    );
    expect(screen.getByTestId('note-write-lock')).not.toHaveAttribute('inert');
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      '12:new',
      expect.stringContaining('stroke-1')
    );
  });

  const failed = (status?: number, message?: string) => {
    const error = new AxiosError('failed');
    if (status) error.response = { status, data: { message } } as never;
    return error;
  };
  const fallback =
    '저장하지 못했어요. 쓴 것은 그대로 있어요. 다시 저장해 주세요.';

  it.each([
    ['4xx 이유 있음', failed(400, '쪽은 50장까지예요.'), '쪽은 50장까지예요.'],
    ['4xx 이유 없음', failed(409), fallback],
    ['500', failed(500, 'x'), fallback],
    ['연결 끊김', failed(), fallback],
    [
      '로그인 만료(HTML 응답)',
      new AuthError(SESSION_EXPIRED),
      SESSION_EXPIRED_MESSAGE,
    ],
  ])('거절: %s 이면 안내는 하나고 쓴 내용이 남는다', async (_, error, text) => {
    mocks.append.mockRejectedValue(error);
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await user.click(screen.getByRole('button', { name: '시험 획 추가' }));
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() =>
      expect(screen.getByTestId('note-add-after')).toBeEnabled()
    );
    expect(mocks.toast.mock.calls).toEqual([[text, { aboveTools: true }]]);
    expect(mocks.saveDraft).toHaveBeenCalledWith(
      '12:new',
      expect.stringContaining('stroke-1')
    );
  });
});

describe('쪽이 들어가는 자리와 50쪽 상한(#919 재리뷰 3·4)', () => {
  it('T-NWR-ADD-MOVEFAIL 자리 옮기기만 실패하면 맨 끝에 넣었다고 알린다', async () => {
    mocks.detail.mockImplementation(() => detailWith([90, 91, 92]));
    mocks.append.mockResolvedValue(appended([90, 91, 92, 140]));
    mocks.updatePage.mockRejectedValue(new Error('net'));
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
    await waitFor(() => toasted('맨 끝에 넣었어요'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/unit-notes/12?pageId=140'
      )
    );
    expect(mocks.toast).not.toHaveBeenCalledWith(
      expect.stringContaining('쪽을 넣지 못했어요')
    );
  });

  it('T-NWR-ADD-NODETAIL 거절: 기존 쪽의 상세를 아직 못 읽었으면 쪽을 넣지 않는다', async () => {
    mocks.detail.mockImplementation(() => ({ data: undefined }));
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
    toasted('불러오는 중');
    expect(mocks.saveVersion).not.toHaveBeenCalled();
    expect(mocks.append).not.toHaveBeenCalled();
  });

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
      expect(mocks.updatePage).toHaveBeenCalledWith(
        12,
        140,
        { position: 3 },
        { ownNotice: true }
      )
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

describe('쪽 추가 뒤에 여는 쪽(3.1.10 결함)', () => {
  const room = (pageId: number) =>
    `/dashboard/student/unit-notes/12?pageId=${pageId}`;

  it('T-NWR-ADD-OPEN 새 노트에서 쪽을 넣으면 방금 넣은 쪽을 연다(기존 쪽이 있는 단원)', async () => {
    mocks.detail.mockImplementation(() => detailWith([1, 2, 3]));
    mocks.append
      .mockResolvedValueOnce(appended([1, 2, 3, 140]))
      .mockResolvedValueOnce(appended([1, 2, 3, 140, 141]));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await draw(user);
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(room(141)));
  });

  it('T-NWR-ADD-OPEN-MOVE 쓰기 화면의 기존 쪽 뒤에 넣으면 그 새 쪽을 연다', async () => {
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
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(room(140)));
  });

  it('T-NWR-ADD-OPEN-FAIL 거절: 빈 쪽 넣기에 실패하면 방금 저장한 쪽을 연다', async () => {
    mocks.append
      .mockResolvedValueOnce(appended([91, 140]))
      .mockRejectedValueOnce(new Error('net'));
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    await draw(user);
    await user.click(screen.getByTestId('note-add-after'));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith(room(140)));
  });

  it('T-NWR-ADD-OPEN-BEFORE 앞에 넣기로 시작해도 방금 넣은 쪽을 연다', async () => {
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
    await user.click(screen.getByTestId('note-page-list-toggle'));
    await user.click(screen.getAllByTestId('note-page-menu-button')[1]!);
    await user.click(screen.getByTestId('note-page-menu-before'));
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/unit-notes/12?pageId=140'
      )
    );
    expect(mocks.updatePage).toHaveBeenCalledWith(
      12,
      140,
      { position: 2 },
      { ownNotice: true }
    );
  });
});
