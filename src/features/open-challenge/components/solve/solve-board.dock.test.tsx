import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SolveBoard } from './solve-board';

const board = (docked: boolean, paperColumns = false) => (
  <SolveBoard
    view={paperColumns ? 'paper' : 'split'}
    full={false}
    orientation="row"
    paperColumns={paperColumns}
    docked={docked}
    problem={<p>문제</p>}
    pad={() => <p data-testid="pad">풀이</p>}
  />
);

const bodyWidth = (width: number) =>
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);

describe('1024 반반 보기에 창을 붙인 배치', () => {
  afterEach(() => vi.restoreAllMocks());

  it('본문이 좁으면 붙어 있는 동안만 위아래로 쌓고, 떼면 좌우로 돌아온다', () => {
    bodyWidth(300);
    const view = render(board(false));
    const body = screen.getByTestId('solve-edit-body');
    const pad = screen.getByTestId('pad');
    expect(body).toHaveAttribute('data-lay', 'row');
    view.rerender(board(true));
    expect(body).toHaveAttribute('data-lay', 'col');
    view.rerender(board(false));
    expect(body).toHaveAttribute('data-lay', 'row');
    // 필기판이 다시 만들어지지 않아 쓴 획이 그대로다
    expect(screen.getByTestId('pad')).toBe(pad);
  });

  it('시험지형 두 열도 같은 조건에서 쌓는다', () => {
    bodyWidth(300);
    render(board(true, true));
    expect(screen.getByTestId('solve-edit-body')).toHaveAttribute(
      'data-lay',
      'col'
    );
  });

  it('위아래로 쌓이면 짝 문제의 세로선을 없앤다', () => {
    bodyWidth(300);
    const paired = (docked: boolean, partnerFirst: boolean) => (
      <SolveBoard
        view="paper"
        full={false}
        orientation="row"
        docked={docked}
        partner={<p>짝</p>}
        partnerFirst={partnerFirst}
        problem={<p>문제</p>}
        pad={() => <p>풀이</p>}
      />
    );
    for (const first of [false, true]) {
      const view = render(paired(true, first));
      expect(view.container.innerHTML).not.toContain('shell:border-r-2');
      view.unmount();
    }
  });

  it('창을 붙여도 본문이 넓으면 좌우 배치 그대로다', () => {
    bodyWidth(720);
    render(board(true));
    expect(screen.getByTestId('solve-edit-body')).toHaveAttribute(
      'data-lay',
      'row'
    );
  });
});
