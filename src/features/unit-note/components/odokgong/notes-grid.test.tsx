import type { UnitNoteNode } from '@/entities/unit-note';
import { renderWithProviders } from '@/tests/utils';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NotesGrid } from './notes-grid';

const node = (pageCount: number): UnitNoteNode => ({
  nodeId: 12,
  parentId: 3,
  subject: 'ALGEBRA',
  unit: 'EXPONENT',
  displayName: '지수',
  depth: 2,
  pageCount,
  penPageCount: pageCount,
  uploadPageCount: 0,
  teachingNoteCount: 0,
  relatedProblemCount: 0,
  masteryScore: 0,
  hintFreeSolveCount: 0,
  leafLevel: 'GRAY',
  lastPageAt: null,
  coverPage: null,
});

describe('S10 개념노트 책장', () => {
  afterEach(() => cleanup());

  it('S10-3 거절: 비어 있는 책등도 첫 노트 작성 대상으로 선택된다', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <NotesGrid
        leaves={[node(0)]}
        view="bundle"
        selectedNodeId={null}
        onSelect={onSelect}
      />
    );

    await user.click(screen.getByRole('button', { name: '지수 첫 노트 쓰기' }));

    expect(onSelect).toHaveBeenCalledWith(12);
  });

  it('S10-4 정상: 노트가 있는 책등도 같은 단원 아래 내용을 연다', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <NotesGrid
        leaves={[node(2)]}
        view="bundle"
        selectedNodeId={null}
        onSelect={onSelect}
      />
    );

    await user.click(screen.getByRole('button', { name: '지수 노트 열기' }));

    expect(onSelect).toHaveBeenCalledWith(12);
  });
});
