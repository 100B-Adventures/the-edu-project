import { SolveBoard } from '@/features/open-challenge/components/solve/solve-board';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const setNarrow = (narrow: boolean) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: narrow && query.includes('max-width'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
};

const board = (props: Partial<Parameters<typeof SolveBoard>[0]> = {}) => (
  <SolveBoard
    view="split"
    full={false}
    orientation="row"
    problem={<p>문제 본문</p>}
    pad={(height) => <p data-testid="pad-height">{height}</p>}
    {...props}
  />
);

describe('디자인 QA dqa26 풀이 틀', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('D26-8 문제·풀이 칸을 감싼 틀은 상자가 있다(display:contents 가 아니다)', () => {
    setNarrow(false);
    render(board());
    const column = screen.getByTestId('solve-own-column');
    expect(column.className).not.toMatch(/(^|\s)contents(\s|$)/);
    expect(column.className).toContain('grid-cols-subgrid');
  });

  it('D26-9 시험지형 두 열(풀이노트·백지)은 문제와 풀이를 한 열로 묶지 않는다', () => {
    setNarrow(false);
    render(board({ view: 'paper', paperColumns: true }));
    expect(screen.getByTestId('solve-edit-body').className).toContain(
      'shell:data-[lay=row]:grid-cols-2'
    );
    expect(screen.getByTestId('solve-own-column').className).not.toContain(
      'flex-col'
    );
  });

  it('D26-9b 풀이 화면 시험지형(짝 없음)은 한 열 그대로다', () => {
    setNarrow(false);
    render(board({ view: 'paper' }));
    expect(screen.getByTestId('solve-own-column').className).toContain(
      'flex-col'
    );
  });

  it('D26-10 1023 이하는 가로 나눔 줄을 위아래로 옮긴다', () => {
    setNarrow(true);
    render(board());
    const splitter = screen.getByTestId('solve-splitter');
    expect(splitter.getAttribute('aria-orientation')).toBe('horizontal');
    const problem = screen.getByTestId('solve-problem');
    Object.defineProperty(problem, 'offsetHeight', {
      configurable: true,
      get: () => 300,
    });
    const before = Number(screen.getByTestId('pad-height').textContent);
    fireEvent.keyDown(splitter, { key: 'ArrowDown' });
    expect(problem.style.height).toBe('340px');
    expect(Number(screen.getByTestId('pad-height').textContent)).toBe(
      before - 40
    );
  });

  it('D26-10b 1024 이상 좌우 배치는 세로 나눔 줄 하나만 있다', () => {
    setNarrow(false);
    render(board());
    expect(
      screen.getByTestId('solve-splitter').getAttribute('aria-orientation')
    ).toBe('vertical');
  });
});
