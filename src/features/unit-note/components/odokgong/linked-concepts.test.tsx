import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LinkedConcepts, pickLinkedConcepts } from './linked-concepts';

const node = (
  nodeId: number,
  parentId: number | null,
  displayName: string,
  unitNotePageCount: number
) => ({
  nodeId: String(nodeId),
  parentId: parentId === null ? null : String(parentId),
  displayName,
  unitNotePageCount,
});

const NODES = [
  node(8, 43, '미분', 3),
  node(9, 43, '도함수', 2),
  node(10, 43, '노트 없는 단원', 0),
  node(43, 28, 'II. 미분', 1),
  node(44, 8, '미분가능성', 1),
];

vi.mock('@/features/weakness-tree/hooks/use-tree', () => ({
  useMyTreeQuery: () => ({
    isPending: false,
    data: { groups: [{ subject: 'MATH', nodes: NODES }] },
  }),
}));
vi.mock('../../hooks/use-unit-note-query', () => ({
  useUnitNoteLibraryQuery: () => ({
    data: {
      nodes: [{ nodeId: 9, coverPage: { viewUrl: 'https://img/9.png' } }],
    },
  }),
}));

describe('이어진 개념 패널', () => {
  it('T-LINK-1 다음 개념·이어서·앞 개념을 노트가 있는 것만 고른다', () => {
    const picked = pickLinkedConcepts(NODES, 8);
    expect(picked.map((p) => [p.relation, p.node.displayName])).toEqual([
      ['다음 개념', '도함수'],
      ['이어서', '미분가능성'],
      ['앞 개념', 'II. 미분'],
    ]);
  });

  it('T-LINK-2 노트가 없는 형제는 싣지 않고, 없는 노드는 빈 목록', () => {
    expect(
      pickLinkedConcepts(NODES, 9).some((p) => p.node.nodeId === '10')
    ).toBe(false);
    expect(pickLinkedConcepts(NODES, 999)).toEqual([]);
  });

  it('T-LINK-3 카드는 그 단원 노트로 가는 링크이고 제목에 개수가 나온다', () => {
    render(<LinkedConcepts nodeId={8} />);
    expect(screen.getByRole('heading', { name: '이어진 개념 3' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /도함수/ }).getAttribute('href')
    ).toBe('/dashboard/student/unit-notes/9');
  });
});
