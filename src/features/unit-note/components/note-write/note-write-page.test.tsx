import type { ReactNode } from 'react';

import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  upload: vi.fn(),
  append: vi.fn(),
  versions: vi.fn().mockResolvedValue([]),
  push: vi.fn(),
  loadDraft: vi.fn().mockResolvedValue(null),
  clearDraft: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.push }),
}));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: (props: Record<string, number>) => (
    <div data-testid="concept-note-comment-props">{JSON.stringify(props)}</div>
  ),
}));

vi.mock('@/features/edit-shell/components/edit-shell', async () => {
  const { useEffect, useState } = await import('react');
  const { EditShellActionsContext } = await import(
    '@/features/edit-shell/model/shell-actions'
  );
  return {
    EditShell: ({
      children,
      bottomBar,
      extraPanels = [],
      onFullChange,
    }: {
      children: ReactNode;
      bottomBar?: ReactNode;
      extraPanels?: Array<{ id: string; label: string }>;
      onFullChange?: (full: boolean) => void;
    }) => {
      // 실제 셸처럼 전체 화면 상태와 Esc 를 셸이 들고, 쓰기 화면은 알림만 받는다.
      const [full, setFull] = useState(false);
      useEffect(() => onFullChange?.(full), [full, onFullChange]);
      useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
          if (event.key === 'Escape') setFull(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, []);
      return (
        <EditShellActionsContext.Provider
          value={{
            openPanel: () => undefined,
            dockPanel: () => undefined,
            view: 'split',
            full,
            setFull,
          }}
        >
          {children}
          {bottomBar}
          {extraPanels.map((panel) => (
            <i
              key={panel.id}
              data-testid={`rail-panel-${panel.id}`}
            >
              {panel.label}
            </i>
          ))}
        </EditShellActionsContext.Provider>
      );
    },
  };
});

vi.mock('@/features/schedule/api/schedule-api', () => ({
  scheduleApi: { createActivitySession: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    saveVersion: mocks.saveVersion,
    versions: mocks.versions,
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
  saveNoteDraft: vi.fn().mockResolvedValue(undefined),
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
  })
);

vi.mock('@/shared/components/drawing', () => ({
  useDrawingUpload: () => ({ uploadDrawingAsync: mocks.upload }),
  usePadControls: () => ({
    tool: 'pen',
    setTool: vi.fn(),
    canUndo: false,
    undo: vi.fn(),
    color: '#1d1f23',
    size: 5,
    setColor: vi.fn(),
    setSize: vi.fn(),
  }),
  PenOptionsPopover: ({ testId }: { testId?: string }) => (
    <div data-testid={testId}>색·굵기</div>
  ),
  SolutionDrawingPad: ({
    onStrokesChange,
    initialStrokes,
    backgroundImageUrl,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
    initialStrokes?: Array<{ id: string }>;
    backgroundImageUrl?: string | null;
  }) => (
    <>
      {backgroundImageUrl && (
        <span data-testid="pad-paper-photo">{backgroundImageUrl}</span>
      )}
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

describe('S10 실제 unit-note version caller', () => {
  it('S10-VERSION-1 저장이 성공하면 그 쪽의 노트 보기로 이동한다(시안 note.write→note.view)', async () => {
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
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/unit-notes/12?pageId=91'
      )
    );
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
  it('T-NWR-NEW-1 필기를 올려 이 단원에 새 쪽을 만들고(저장 호출 1건), 그 새 쪽의 노트 보기로 간다', async () => {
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
    expect(mocks.versions).not.toHaveBeenCalledWith(undefined);
    expect(screen.getByRole('button', { name: '노트 저장' })).toBeDisabled();

    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '노트 저장' }));

    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith(
        '/dashboard/student/unit-notes/12?pageId=128'
      )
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
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '노트 저장' }));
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
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '노트 저장' }));
    await waitFor(() => expect(mocks.append).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 200));
    await user.click(screen.getByRole('button', { name: '노트 저장' }));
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
    expect(
      await screen.findByRole('button', { name: '노트 저장' })
    ).toBeDisabled();
    expect(
      screen.queryByPlaceholderText('필기에 덧붙일 설명이 있으면 적어보세요')
    ).toBeNull();
    expect(screen.getByRole('button', { name: /^펜/ })).toBeVisible();
    expect(screen.getByRole('button', { name: '지우개' })).toBeVisible();
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeVisible();
    expect(screen.getByTestId('note-upload-button')).toBeVisible();
    expect(mocks.append).not.toHaveBeenCalled();
  });
});

describe('N-13 이미 고른 펜을 한 번 더 누르면 색·굵기 칸이 열린다(시안 solve.html:716)', () => {
  it('T-NWR-PEN-1 펜 두 번째 누름에 열리고 세 번째에 닫히며, 지우개를 누르면 닫힌다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    const pen = await screen.findByRole('button', { name: /^펜/ });
    expect(screen.queryByTestId('note-write-pen-popover')).toBeNull();
    await user.click(pen);
    expect(screen.getByTestId('note-write-pen-popover')).toBeVisible();
    await user.click(pen);
    expect(screen.queryByTestId('note-write-pen-popover')).toBeNull();
    await user.click(pen);
    await user.click(screen.getByRole('button', { name: '지우개' }));
    expect(screen.queryByTestId('note-write-pen-popover')).toBeNull();
  });
});

describe('A137 종이 노트 사진은 이 필기 칸에 붙는다(시안 solve.html:745)', () => {
  it('T-NWR-PHOTO-1 사진을 고르면 칸에 붙고 저장이 열리며, 저장 때 사진을 바탕으로 함께 올린다', async () => {
    mocks.upload.mockClear();
    mocks.upload.mockResolvedValue({ mediaId: 'media-photo' });
    mocks.append.mockResolvedValue({
      detail: { pages: [{ pageId: 91 }, { pageId: 140 }] },
    });
    mocks.versions.mockResolvedValue([
      { id: 930100, versionNo: 1, handwriting: '{"strokes":[]}' },
    ]);
    URL.createObjectURL = vi.fn(() => 'blob:paper');
    URL.revokeObjectURL = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    expect(
      await screen.findByRole('button', { name: '노트 저장' })
    ).toBeDisabled();
    const file = new File(['x'], 'paper.png', { type: 'image/png' });
    await user.upload(screen.getByTestId('note-upload-input'), file);
    expect(await screen.findByTestId('pad-paper-photo')).toBeVisible();
    expect(screen.getByTestId('note-paper-photo-name')).toHaveTextContent(
      'paper.png'
    );
    const save = screen.getByRole('button', { name: '노트 저장' });
    expect(save).toBeEnabled();
    await user.click(save);
    await waitFor(() =>
      expect(mocks.upload).toHaveBeenCalledWith(
        expect.objectContaining({ paperPhoto: file })
      )
    );
  });
});

describe('T-ELM 노트 쓰기 요소(FDD §20.4.16)', () => {
  it('T-ELM-NW5 오른쪽 줄에 해설·AI 질문·문제·참고자료 창이 실리고 쓰기 도구 줄이 있다', async () => {
    renderWithProviders(<NoteWritePage nodeId={12} />);
    for (const id of ['explanation', 'ai-ask', 'problem', 'references']) {
      expect(await screen.findByTestId(`rail-panel-${id}`)).toBeTruthy();
    }
  });
});

describe('F16 모바일 펜 도구 줄의 핀 표시 끄기', () => {
  it('F16-PIN-1 모바일 폭에서 핀 표시 끄기를 누르면 고칠 핀 칸이 사라지고 다시 켤 수 있다', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const user = userEvent.setup();
    try {
      renderWithProviders(
        <NoteWritePage
          nodeId={12}
          pageId={91}
        />
      );
      const toggle = await screen.findByTestId('note-write-pin-toggle');
      expect(toggle).toHaveTextContent('핀 표시 끄기');
      await user.click(toggle);
      expect(toggle).toHaveTextContent('핀 표시 켜기');
      await user.click(toggle);
      expect(toggle).toHaveTextContent('핀 표시 끄기');
    } finally {
      window.matchMedia = original;
    }
  });

  it('A135 전체 화면 단추를 누르면 필기 칸이 화면을 채우고(data-full), 다시 누르거나 Esc 로 돌아온다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    const paper = await screen.findByTestId('note-write-paper');
    expect(paper).toHaveAttribute('data-full', 'false');
    await user.click(screen.getByTestId('note-write-full'));
    expect(paper).toHaveAttribute('data-full', 'true');
    await user.keyboard('{Escape}');
    expect(paper).toHaveAttribute('data-full', 'false');
  });

  it('A219 종이 노트 사진을 붙이면 레벨·그래프 보러 가기가 내 성과(/learning)로 가는 링크로 생기고, 사진이 없으면 없다', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NoteWritePage nodeId={12} />);
    expect(screen.queryByTestId('note-write-level-link')).toBeNull();
    const input = await screen.findByTestId('note-upload-input');
    await user.upload(
      input,
      new File(['x'], 'paper.png', { type: 'image/png' })
    );
    expect(await screen.findByTestId('note-write-level-link')).toHaveAttribute(
      'href',
      '/learning'
    );
  });
});
