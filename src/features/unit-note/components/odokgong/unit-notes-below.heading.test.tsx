import { renderWithProviders } from '@/tests/utils';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { UnitNotesBelow } from './unit-notes-below';

vi.mock('@/entities/solution-note', () => ({
  solutionNoteKeys: { byNode: (nodeId: number) => ['solution-note', nodeId] },
  solutionNoteRepository: {
    getHistoryByNode: vi.fn().mockResolvedValue({ items: [] }),
  },
}));
vi.mock('@/entities/unit-note', () => ({
  repository: { getVersions: vi.fn() },
}));
vi.mock('@/features/concept-note-comment', () => ({
  ConceptNoteCommentContainer: () => null,
}));
vi.mock('@/features/unit-note/hooks/use-unit-note-query', () => ({
  useRenameUnitNote: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteLibraryQuery: () => ({
    data: {
      nodes: [
        {
          nodeId: 7,
          subject: 'CALCULUS_1',
          displayName: 'II. 미분',
          parentId: null,
        },
        { nodeId: 8, subject: 'CALCULUS_1', displayName: '미분', parentId: 7 },
      ],
    },
  }),
  useAppendUnitNotePages: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUnitNoteDetailQuery: () => ({
    data: {
      nodes: [
        {
          nodeId: 7,
          subject: 'CALCULUS_1',
          displayName: 'II. 미분',
          parentId: null,
        },
        { nodeId: 8, subject: 'CALCULUS_1', displayName: '미분', parentId: 7 },
      ],
      detail: { pages: [] },
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('../unit-note-editor', () => ({ UnitNoteEditor: () => null }));
vi.mock('./note-upload-button', () => ({ NoteUploadButton: () => null }));

describe('내 노트 펼친 칸 머리(시안 notes.html:166 .bo16 h2)', () => {
  it('T-NOTE-R4-3 펼친 칸 제목은 과목과 대단원 이름이고 그 아래 개념노트·풀이노트 두 칸이 나온다', async () => {
    renderWithProviders(
      <UnitNotesBelow
        nodeId={8}
        onOpenImport={vi.fn()}
      />
    );
    expect(await screen.findByTestId('unit-heading')).toHaveTextContent(
      '미적분Ⅰ II. 미분'
    );
    expect(screen.getByTestId('unit-concept-col')).toBeInTheDocument();
    expect(screen.getByTestId('unit-solution-col')).toBeInTheDocument();
  });
});
