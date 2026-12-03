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
  saveNoteDraft: vi.fn(),
}));

vi.mock('@/shared/components/drawing', () => ({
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
});
