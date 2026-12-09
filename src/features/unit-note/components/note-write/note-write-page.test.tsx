import type { ReactNode } from 'react';

import { renderWithProviders } from '@/tests/utils';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NoteWritePage } from './note-write-page';

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  versions: vi.fn().mockResolvedValue([]),
  push: vi.fn(),
  loadDraft: vi.fn().mockResolvedValue(null),
  clearDraft: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: (props: Record<string, number>) => (
    <div data-testid="concept-note-comment-props">{JSON.stringify(props)}</div>
  ),
}));

vi.mock('@/features/edit-shell/components/edit-shell', () => ({
  EditShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('@/features/schedule/api/schedule-api', () => ({
  scheduleApi: { createActivitySession: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    saveVersion: mocks.saveVersion,
    versions: mocks.versions,
  },
}));

vi.mock('@/features/unit-note/lib/note-draft-store', () => ({
  saveNoteDraft: vi.fn().mockResolvedValue(undefined),
  loadNoteDraft: mocks.loadDraft,
  clearNoteDraft: mocks.clearDraft,
}));

vi.mock('@/shared/components/drawing', () => ({
  usePadControls: () => ({
    tool: 'pen',
    setTool: vi.fn(),
    canUndo: false,
    undo: vi.fn(),
  }),
  SolutionDrawingPad: ({
    onStrokesChange,
    initialStrokes,
  }: {
    onStrokesChange: (strokes: Array<{ id: string; points: never[] }>) => void;
    initialStrokes?: Array<{ id: string }>;
  }) => (
    <>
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
  it('S10-VERSION-1 새 판 저장이 성공하면 그 쪽의 노트 보기로 이동한다(시안 note.write→note.view)', async () => {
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
    await user.click(screen.getByRole('button', { name: '새 판 저장' }));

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
          text: '판 2에 적은 설명',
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

    expect(await screen.findByDisplayValue('판 2에 적은 설명')).toBeVisible();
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
});
