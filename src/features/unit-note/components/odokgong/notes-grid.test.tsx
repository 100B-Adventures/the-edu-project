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
  openPins: 0,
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
        onNewUnit={vi.fn()}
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
        onNewUnit={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: '지수 노트 열기' }));

    expect(onSelect).toHaveBeenCalledWith(12);
  });

  it('T-NOTE-PINS-1 남은 핀이 있는 단원 묶음에만 남은 핀 N 배지를 보인다', () => {
    renderWithProviders(
      <NotesGrid
        leaves={[{ ...node(1), openPins: 2 }]}
        view="bundle"
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
      />
    );
    expect(screen.getByTestId('notes-open-pins')).toHaveTextContent(
      '남은 핀 2'
    );
  });

  it('T-NOTE-PINS-2 거절: 남은 핀이 0이면 배지를 그리지 않는다', () => {
    renderWithProviders(
      <NotesGrid
        leaves={[node(1)]}
        view="bundle"
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
      />
    );
    expect(screen.queryByTestId('notes-open-pins')).toBeNull();
  });
});
