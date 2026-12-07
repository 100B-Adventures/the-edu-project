import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { UnitPanel } from './review-panels';

const units = [
  {
    treeNodeId: 11,
    name: '미분',
    count: 6,
    dueNow: 2,
    byReviewCount: [3, 2, 1, 0, 0],
  },
  {
    treeNodeId: null,
    name: '적분',
    count: 0,
    dueNow: 0,
    byReviewCount: [0, 0, 0, 0, 0],
  },
];

describe('N회독 단원별 보기(시안 review.html drawUnit)', () => {
  it('T-REV-UNIT-1 단원마다 복습 횟수별 쌓은 막대와 "N문제" 를 그린다', () => {
    render(
      <UnitPanel
        units={units}
        filter={{ kind: 'all' }}
        onPick={vi.fn()}
      />
    );
    expect(screen.getByRole('heading', { name: '단원별' })).toBeVisible();
    const bars = screen.getAllByTestId('review-unit-bar');
    expect(bars).toHaveLength(2);
    // 값이 0 인 칸은 그리지 않고, 있는 칸은 값을 글자로 보인다.
    expect(bars[0]?.children).toHaveLength(3);
    expect(bars[0]).toHaveTextContent('321');
    expect(screen.getByText(/6문제 · 지금 2/)).toBeVisible();
  });

  it('T-REV-UNIT-2 단원 줄을 누르면 그 단원 노드로 고르고, 노드 없는 단원은 누를 수 없다', () => {
    const onPick = vi.fn();
    render(
      <UnitPanel
        units={units}
        filter={{ kind: 'all' }}
        onPick={onPick}
      />
    );
    const rows = screen.getAllByTestId('review-unit');
    fireEvent.click(rows[0] as HTMLElement);
    expect(onPick).toHaveBeenCalledWith(11);
    expect(rows[1]).toBeDisabled();
  });
});
