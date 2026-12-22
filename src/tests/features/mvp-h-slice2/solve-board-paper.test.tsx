import { SolveBoard } from '@/features/open-challenge/components/solve/solve-board';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const renderBoard = (view: 'paper' | 'split') =>
  render(
    <SolveBoard
      view={view}
      full={false}
      orientation="row"
      problem={<p>문제</p>}
      pad={() => <div data-drawing-surface>필기판</div>}
    />
  );

describe('풀이 본문 틀 시험지형(시안 solve.html .paper canvas)', () => {
  it('T-F1-SB1 시험지형은 필기판 격자를 걷어 흰 종이 한 장으로 보인다', () => {
    renderBoard('paper');
    expect(screen.getByTestId('solve-pad').className).toContain(
      '[&_[data-drawing-surface]]:bg-none!'
    );
  });

  it('T-F1-SB2 반반 보기는 격자를 그대로 둔다(시안 .pad 격자)', () => {
    renderBoard('split');
    expect(screen.getByTestId('solve-pad').className).not.toContain('bg-none!');
  });

  it('T-FQA5-SB3 반반 보기는 문제 칸과 풀이 칸이 격자 바로 아래 두 칸이다(시안 .body > .prob·.paper, 배치 측정이 두 열을 센다)', () => {
    renderBoard('split');
    const grid = screen.getByTestId('solve-edit-body');
    expect(screen.getByTestId('solve-problem').parentElement).toBe(grid);
    expect(screen.getByTestId('solve-pad').parentElement).toBe(grid);
    expect(screen.queryByTestId('solve-own-column')).toBeNull();
  });

  it('T-FQA5-SB4 시험지형은 문제와 풀이를 한 열로 묶는다', () => {
    renderBoard('paper');
    expect(screen.getByTestId('solve-own-column')).toContainElement(
      screen.getByTestId('solve-pad')
    );
  });
});
