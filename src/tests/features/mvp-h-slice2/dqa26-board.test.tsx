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

// jsdom 에는 PointerEvent 가 없어 clientY 가 실리지 않는다
const movePointer = (node: Element, clientY: number) =>
  fireEvent(node, new MouseEvent('pointermove', { bubbles: true, clientY }));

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

  // 화면 높이 768(jsdom) → 문제 + 풀이 = 520
  const heights = () => ({
    problem: screen.getByTestId('solve-problem').style.height,
    pad: Number(screen.getByTestId('pad-height').textContent),
  });

  it.each([
    ['split', '177px', 343],
    ['problem', '312px', 208],
    ['solution', '83px', 437],
  ] as const)(
    'D26-10 1023 이하 %s 보기의 처음 문제 칸은 34·60·16% 다',
    (view, problem, pad) => {
      setNarrow(true);
      render(board({ view }));
      expect(heights()).toEqual({ problem, pad });
    }
  );

  it('D26-10c 가로 나눔 줄을 끌면 문제 칸이 10~70% 안에서 바뀌고 누름 영역이 44px 이상이다', () => {
    setNarrow(true);
    render(board());
    const splitter = screen.getByTestId('solve-splitter');
    expect(splitter.getAttribute('aria-orientation')).toBe('horizontal');
    // 그려진 줄 14px + 위아래 16px
    expect(splitter.className).toContain('h-3.5');
    expect(splitter.className).toContain('before:-top-4');
    expect(splitter.className).toContain('before:-bottom-4');
    fireEvent.keyDown(splitter, { key: 'ArrowDown' });
    expect(heights()).toEqual({ problem: '217px', pad: 303 });
    fireEvent.pointerDown(splitter, { pointerId: 1 });
    movePointer(splitter, 5000);
    expect(heights()).toEqual({ problem: '364px', pad: 156 });
    movePointer(splitter, 0);
    expect(heights()).toEqual({ problem: '52px', pad: 468 });
  });

  it.each([
    ['1023 이하', true, 'row'],
    ['1024 이상 좌우', false, 'row'],
    ['1024 이상 위아래', false, 'col'],
  ] as const)(
    'D26-11 문제 크게는 %s에서 나눔 줄이 없고 저장한 비율도 쓰지 않는다',
    (_, narrow, orientation) => {
      setNarrow(narrow);
      localStorage.setItem('odok.solve.split', '30');
      render(board({ view: 'problem', orientation }));
      expect(screen.queryByTestId('solve-splitter')).toBeNull();
      expect(screen.getByTestId('solve-edit-body').className).not.toContain(
        'grid-cols-[3fr_7fr]'
      );
      expect(screen.getByTestId('solve-problem').style.height).toBe(
        narrow || orientation === 'col' ? '312px' : ''
      );
    }
  );

  it.each(['split', 'solution'] as const)(
    'D26-11b 1024 이상 좌우 %s 보기에는 세로 나눔 줄이 있다',
    (view) => {
      setNarrow(false);
      render(board({ view }));
      expect(
        screen.getByTestId('solve-splitter').getAttribute('aria-orientation')
      ).toBe('vertical');
    }
  );

  it('D26-10b 1024 이상 좌우 배치는 세로 나눔 줄 하나만 있다', () => {
    setNarrow(false);
    render(board());
    expect(
      screen.getByTestId('solve-splitter').getAttribute('aria-orientation')
    ).toBe('vertical');
  });
});
