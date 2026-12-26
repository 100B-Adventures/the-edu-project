import { NoteWritePage } from '@/features/unit-note/components/note-write/note-write-page';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const mocks = vi.hoisted(() => ({
  saveVersion: vi.fn(),
  versions: vi.fn(),
  createActivitySession: vi.fn(),
}));

vi.mock('@/features/edit-shell/components/edit-shell', () => ({
  EditShell: ({
    children,
    bottomBar,
  }: {
    children: React.ReactNode;
    bottomBar?: React.ReactNode;
  }) => (
    <div>
      {children}
      {bottomBar}
    </div>
  ),
}));
vi.mock('@/features/unit-note/components/note-write/reference-drawer', () => ({
  ReferenceDrawer: () => null,
}));
vi.mock('@/shared/components/drawing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/components/drawing')>()),
  useDrawingUpload: () => ({ uploadDrawingAsync: vi.fn() }),
  usePadControls: () => ({
    tool: 'pen',
    setTool: vi.fn(),
    canUndo: false,
    undo: vi.fn(),
  }),
  SolutionDrawingPad: ({
    onStrokesChange,
  }: {
    onStrokesChange: (value: unknown[]) => void;
  }) => (
    <button
      type="button"
      onClick={() => onStrokesChange([{ id: 'stroke-1', points: [] }])}
    >
      시험 획 추가
    </button>
  ),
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
          pages: [{ pageId: 9 }],
          teachingLayers: [],
          relatedProblems: [],
        },
      },
    }),
  })
);
vi.mock('@/features/unit-note/api/collaboration-api', () => ({
  collaborationApi: {
    saveVersion: mocks.saveVersion,
    versions: mocks.versions,
  },
}));
vi.mock('@/features/schedule/api/schedule-api', () => ({
  scheduleApi: { createActivitySession: mocks.createActivitySession },
}));

describe('MVP-H 조각 2 노트 쓰기', () => {
  it('T-EDS-1 손글씨 획을 판에 저장하고 활동 시간도 연결한다', async () => {
    mocks.saveVersion.mockResolvedValue({ id: 3, versionNo: 2 });
    mocks.versions.mockResolvedValue([]);
    mocks.createActivitySession.mockResolvedValue({ id: 7, actualMinutes: 1 });
    const user = userEvent.setup();
    renderWithQuery(
      <NoteWritePage
        nodeId={12}
        pageId={9}
      />
    );

    // 저장한 판 조회가 끝나야 필기 칸이 열린다(S10 재열기).
    await user.click(
      await screen.findByRole('button', { name: '시험 획 추가' })
    );
    await user.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(mocks.saveVersion).toHaveBeenCalled());
    const handwriting = mocks.saveVersion.mock.calls.at(0)?.[2];
    expect(handwriting).toBeDefined();
    expect(JSON.parse(handwriting ?? '{}').strokes).toHaveLength(1);
    expect(mocks.createActivitySession).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'NOTE_WRITE',
        // 같은 쪽을 다시 저장해도 409 가 나지 않도록 저장한 판(id 3)을 키로 쓴다.
        refType: 'UNIT_NOTE_VERSION',
        refId: 3,
      })
    );
  });
});
