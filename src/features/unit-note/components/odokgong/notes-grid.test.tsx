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

  it('S10-3 거절: 비어 있는 책등도 죽지 않고 단원 노트 화면(첫 노트 쓰기)으로 이어진다', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <NotesGrid
        leaves={[node(0)]}
        view="bundle"
      />
    );

    const link = screen.getByRole('link', { name: '지수 첫 노트 쓰기' });
    expect(link).toHaveAttribute('href', '/dashboard/student/unit-notes/12');
    await user.click(link);
  });

  it('S10-4 정상: 노트가 있는 책등은 단원 노트 보기로 가는 링크다', async () => {
    renderWithProviders(
      <NotesGrid
        leaves={[node(2)]}
        view="book"
      />
    );

    expect(screen.getByRole('link', { name: '지수 노트 열기' })).toHaveAttribute(
      'href',
      '/dashboard/student/unit-notes/12'
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
