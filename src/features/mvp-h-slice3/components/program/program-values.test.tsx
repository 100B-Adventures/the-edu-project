import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Program } from '../../model/types';
import { ProgramGrowth } from './program-growth';
import { ProgramPath } from './program-path';

const program = {
  totalDays: 58,
  currentDay: 2,
  bufferCoupons: 2,
  stats: null,
} as unknown as Program;

describe('58일 진행 시안 값 (p58-path.html)', () => {
  it('T-P58-VAL-1 버퍼 쿠폰 칸에 티켓 아이콘이 있다', () => {
    render(
      <ProgramPath
        program={program}
        days={[]}
        selectedDay={null}
        onSelect={vi.fn()}
        loading={false}
        failed={false}
      />
    );
    expect(screen.getByTestId('p58-buffer-icon')).toBeInTheDocument();
    expect(screen.getByTestId('p58-buffer')).toHaveTextContent('2장버퍼 쿠폰');
  });

  it('T-P58-VAL-2 성장 칸은 시안 4단계 색 class 와 고정 비율을 쓴다', () => {
    const days = [1, 3, 6, 12].map((sum, index) => ({
      dayNo: index + 1,
      status: 'COMPLETED',
      dayStats: { solved: sum, notes: 0, pins: 0 },
    }));
    render(
      <ProgramGrowth
        program={{ ...program, currentDay: 9 }}
        days={days as never}
        visibleOnMobile
      />
    );
    const cells = screen.getAllByRole('button', { name: /일째/ }).slice(0, 4);
    cells.forEach((cell, index) => {
      expect(cell).toHaveClass('p58-heat-cell', `p58-heat-${index + 1}`);
    });
  });
});
