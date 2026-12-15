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
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
      />
    );
    const badge = screen.getByTestId('notes-open-pins');
    expect(badge).toHaveTextContent('2');
    expect(badge).toHaveAttribute('aria-label', '남은 핀 2개');
  });

  it('T-NOTE-PINS-2 거절: 남은 핀이 0이면 배지를 그리지 않는다', () => {
    renderWithProviders(
      <NotesGrid
        leaves={[node(1)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
      />
    );
    expect(screen.queryByTestId('notes-open-pins')).toBeNull();
  });

  it('T-NOTE-S10-FOLD-1 폴더 이름 줄에 단원 이름과 쪽 수가 있고 새 단원 칸은 showNewUnit 이 거짓이면 없다', () => {
    renderWithProviders(
      <NotesGrid
        leaves={[node(3)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        showNewUnit={false}
        onNewUnit={vi.fn()}
      />
    );
    expect(screen.getByText('지수')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.queryByTestId('notes-new-unit')).toBeNull();
  });

  it('A205-1 끝의 점선 칸은 다음 안 쓴 단원 이름으로 "<단원> 첫 노트 쓰기" 라 불리고 누르면 단원 고르기를 연다', async () => {
    const onNewUnit = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <NotesGrid
        leaves={[node(3)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        nextUnitName="III. 적분"
        onNewUnit={onNewUnit}
      />
    );
    const tile = screen.getByRole('button', { name: /III. 적분 첫 노트 쓰기/ });
    expect(tile).toHaveTextContent('새 단원');
    await user.click(tile);
    expect(onNewUnit).toHaveBeenCalledTimes(1);
  });

  it('N5 묶음 한 장 수는 개념 + 풀이 합쳐 최대 3장이고, 뒤 장에 hover 로 1.6배 벌어지는 클래스가 있다', () => {
    const { container } = renderWithProviders(
      <NotesGrid
        leaves={[node(1)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
        solutionCounts={{ 12: 4 }}
      />
    );
    const back = container.querySelectorAll('span[aria-hidden="true"]');
    expect(back).toHaveLength(2);
    expect(back[1]?.className).toContain('group-hover:-rotate-[6.4deg]');
    expect(back[0]?.className).toContain('group-hover:-rotate-[12.8deg]');
  });

  it('N5 거절: 개념 1장·풀이 0장이면 뒤 장이 없어 벌어지지 않는다', () => {
    const { container } = renderWithProviders(
      <NotesGrid
        leaves={[node(1)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
      />
    );
    expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(
      0
    );
  });

  it('N5 개념 1장 + 풀이 1장이면 뒤 장이 하나 생긴다', () => {
    const { container } = renderWithProviders(
      <NotesGrid
        leaves={[node(1)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
        solutionCounts={{ 12: 1 }}
      />
    );
    expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(
      1
    );
  });

  it('S10-4 폴더 숫자는 개념노트 + 풀이노트를 합친 한 숫자이고, 풀이만 있는 단원도 채워진 폴더다', () => {
    renderWithProviders(
      <NotesGrid
        leaves={[node(0)]}
        selectedNodeId={null}
        onSelect={vi.fn()}
        onNewUnit={vi.fn()}
        solutionCounts={{ 12: 2 }}
      />
    );
    expect(screen.getByText('2')).toBeTruthy();
  });
});
