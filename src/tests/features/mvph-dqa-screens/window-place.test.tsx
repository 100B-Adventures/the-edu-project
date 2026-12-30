import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { EditToolbar } from '@/shared/components/drawing/ui/edit-toolbar';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const setWidth = (value: number) =>
  Object.defineProperty(window, 'innerWidth', { configurable: true, value });

const reopen = (width: number, problem: { left: number; width: number }) => {
  setWidth(width);
  renderWithQuery(
    <EditShell
      rail={{ screen: 'solve' }}
      extraPanels={[
        { id: 'explanation', label: '해설', content: <div>해설 내용</div> },
      ]}
    >
      <div data-testid="solve-problem">문제</div>
    </EditShell>
  );
  vi.spyOn(
    screen.getByTestId('solve-problem'),
    'getBoundingClientRect'
  ).mockReturnValue({
    ...new DOMRect(problem.left, 140, problem.width, 680),
    left: problem.left,
    right: problem.left + problem.width,
    width: problem.width,
    height: 680,
  } as DOMRect);
  fireEvent.click(screen.getByTestId('edit-rail-explanation'));
  const style = screen.getByTestId('floating-explanation').style;
  return { left: parseInt(style.left, 10), width: parseInt(style.width, 10) };
};

describe('해설 창을 다시 열 때 자리(정의서 day.solnote N2: 문제 칸 위)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    setWidth(1024);
  });

  it.each([
    [1024, 232, 334, 240, 360],
    [1440, 258, 516, 326, 440],
  ])(
    '%i 폭: 처음 뜰 때처럼 문제 칸 위에 열려 풀이 칸 오른쪽 단추를 가리지 않는다',
    (width, left, problemWidth, x, w) => {
      expect(reopen(width, { left, width: problemWidth })).toEqual({
        left: x,
        width: w,
      });
    }
  );

  it('거절: 문제 칸이 안 보이면(풀이 크게) 도구 줄 왼쪽에 연다', () => {
    expect(reopen(1440, { left: 0, width: 0 }).left).toBeGreaterThan(700);
  });
});

describe('펜 창은 바깥을 누르면 닫힌다(열린 채 떠 있는 창 입력 줄·안내 카드를 덮지 않는다)', () => {
  const controls = {
    tool: 'pen' as const,
    color: '#000',
    size: 3,
    canUndo: false,
    canRedo: false,
    setTool: vi.fn(),
    setColor: vi.fn(),
    setSize: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
  };
  const open = () => {
    renderWithQuery(
      <>
        <button type="button">바깥</button>
        <EditToolbar
          controls={controls as never}
          onPhoto={() => {}}
          photoLabel="사진"
        />
      </>
    );
    fireEvent.click(screen.getByTestId('edit-tool-pen'));
    return screen.getByRole('group', { name: '펜 색과 굵기' });
  };

  it('바깥을 누르면 닫힌다', () => {
    open();
    fireEvent.pointerDown(screen.getByRole('button', { name: '바깥' }));
    expect(screen.queryByRole('group', { name: '펜 색과 굵기' })).toBeNull();
  });

  it('거절: 창 안을 누르면 닫히지 않는다', () => {
    const popover = open();
    fireEvent.pointerDown(popover.querySelector('button') as HTMLElement);
    expect(popover).toBeInTheDocument();
  });
});
