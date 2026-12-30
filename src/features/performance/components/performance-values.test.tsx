import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatGrid } from './stat-grid';
import { WeekGroups } from './week-groups';

const block = {
  pagesWritten: 18,
  revisions: 46,
  blankSolves: 42,
  reviews: 31,
  exp: 320,
};

describe('내 성과 시안 글자 크기 (perf.html)', () => {
  it('T-PERF-VAL-1 첫 칸만 폰에서도 큰 숫자(34)를 쓴다', () => {
    render(
      <StatGrid
        total={block as never}
        delta={block as never}
        period={'week' as never}
        deltaLabel="이번 주"
      />
    );
    expect(screen.getByText('64')).toHaveClass(
      'perf-stat-value',
      'perf-stat-value-lead'
    );
    expect(screen.getByText('42문제')).toHaveClass('perf-stat-value');
    expect(screen.getByText('42문제')).not.toHaveClass('perf-stat-value-lead');
    expect(screen.getByText('백지 풀이')).toHaveClass('perf-stat-label');
  });

  it('T-PERF-VAL-2 "주마다 묶어 보기" 는 구획 제목 크기다', () => {
    render(<WeekGroups weeks={[]} />);
    expect(
      screen.getByRole('heading', { name: '주마다 묶어 보기' })
    ).toHaveClass('perf-h2');
  });
});
