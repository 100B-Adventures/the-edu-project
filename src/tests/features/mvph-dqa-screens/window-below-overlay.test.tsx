import { EditShell } from '@/features/edit-shell/components/edit-shell';
import { DOCK_KEY } from '@/features/edit-shell/model/use-shell-persistence';
import { Dialog } from '@/shared/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/components/ui/popover';
import { Select } from '@/shared/components/ui/select';
import { PAPER_FOCUS_KEY } from '@/shared/hooks/use-paper-focus';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../mvp-h-slice1/helpers';

const HEAD_BOTTOM = 133;
const BAR_TOP = 690;
const rect = (x: number, y: number, width: number, height: number) =>
  ({
    x,
    y,
    width,
    height,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
    toJSON: () => ({}),
  }) as DOMRect;
const RECTS: Record<string, DOMRect> = {
  'edit-shell-header': rect(100, 13, 900, HEAD_BOTTOM - 13),
  'focus-strip': rect(300, 8, 400, 40),
  'edit-bottom-bar': rect(16, BAR_TOP, 990, 60),
  'solve-problem': rect(232, 140, 334, 540),
  // 머리줄에서 아래로 늘어진 보기 이름표
  'view-mode-tip': rect(60, 130, 56, 20),
};
const setSize = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: height,
  });
};
const box = (panelId: string) => {
  const style = screen.getByTestId(`floating-${panelId}`).style;
  return { top: parseInt(style.top, 10), height: parseInt(style.height, 10) };
};
const open = () => {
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
};
const rail = (panelId: string) =>
  fireEvent.click(screen.getByTestId(`edit-rail-${panelId}`));
const enterFull = () => fireEvent.click(screen.getByTestId('focus-strip-full'));

describe('떠 있는 창 머리는 전체 화면 머리줄 밑에 깔리지 않는다', () => {
  beforeEach(() => {
    setSize(1024, 768);
    // 전체 화면으로 들어가는 단추는 집중 위 띠에 있다.
    localStorage.setItem(PAPER_FOCUS_KEY, '1');
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        return (
          RECTS[this.getAttribute('data-testid') ?? ''] ?? rect(0, 0, 0, 0)
        );
      }
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  const expectClear = (panelId: string) => {
    const { top, height } = box(panelId);
    expect(top).toBeGreaterThanOrEqual(HEAD_BOTTOM);
    expect(top + height).toBeLessThanOrEqual(BAR_TOP);
  };

  it('전체 화면에서 해설을 다시 열면 머리줄 아래·도구 막대 위에 뜬다', () => {
    open();
    enterFull();
    rail('explanation');
    expectClear('explanation');
  });

  it('창을 연 채 전체 화면에 들어가면 내려오고, 끄면 원래 자리(84)로 돌아간다', () => {
    open();
    rail('explanation');
    expect(box('explanation').top).toBe(84);
    enterFull();
    expectClear('explanation');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(box('explanation').top).toBe(84);
  });

  // jsdom 에는 PointerEvent 가 없어 좌표를 실은 MouseEvent 에 pointerId 를 얹어 보낸다.
  const pointer = (
    target: HTMLElement | Window,
    type: string,
    [clientX, clientY]: number[]
  ) => {
    const event = new MouseEvent(type, { bubbles: true, clientX, clientY });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    fireEvent(target, event);
  };
  const drag = (node: HTMLElement, from: number[], ...path: number[][]) => {
    pointer(node, 'pointerdown', from);
    path.forEach((point) => pointer(window, 'pointermove', point));
    pointer(window, 'pointerup', path[path.length - 1]!);
  };
  const head = () => screen.getByTestId('floating-head-explanation');
  const exitFull = () => fireEvent.keyDown(window, { key: 'Escape' });
  const left = () =>
    parseInt(screen.getByTestId('floating-explanation').style.left, 10);

  it('개념노트 창을 맨 위로 끌어 둔 채 전체 화면에 들어가도 머리줄 아래에 뜬다', () => {
    open();
    rail('concept-note');
    drag(
      screen.getByTestId('floating-head-concept-note'),
      [600, 100],
      [600, 0]
    );
    enterFull();
    expectClear('concept-note');
  });

  it('보기 이름표가 머리줄 아래로 늘어지면 그 아래에 놓는다', () => {
    open();
    enterFull();
    rail('explanation');
    expect(box('explanation').top).toBeGreaterThanOrEqual(150);
  });

  it('가로로만 끌면 보정한 y·높이를 저장하지 않아, 끄면 원래 84 로 돌아간다', () => {
    open();
    rail('explanation');
    const before = box('explanation');
    enterFull();
    const x = left();
    drag(head(), [300, 170], [360, 171]);
    expect(left()).toBe(x + 60);
    exitFull();
    expect(box('explanation')).toEqual(before);
  });

  it('가로 크기만 바꿔도 저장한 y·높이는 그대로다', () => {
    open();
    rail('explanation');
    const before = box('explanation');
    enterFull();
    drag(
      screen.getByLabelText('해설 e 방향으로 창 크기 조절'),
      [600, 400],
      [640, 400]
    );
    exitFull();
    expect(box('explanation')).toEqual(before);
  });

  it('전체 화면에서 머리줄 위로 끌어도 저장 y 는 머리줄 아래다', () => {
    open();
    enterFull();
    rail('explanation');
    drag(head(), [300, 170], [300, 0]);
    exitFull();
    expect(box('explanation').top).toBeGreaterThanOrEqual(HEAD_BOTTOM);
  });

  it('맨 아래로 끌어 둔 창도 전체 화면에서 도구 막대 위에 남는다', () => {
    open();
    rail('explanation');
    drag(head(), [300, 100], [300, 760]);
    enterFull();
    expectClear('explanation');
    expect(box('explanation').height).toBeGreaterThanOrEqual(160);
  });

  it('전체 화면에서 아래로 옮긴 창은 끈 뒤에도 화면 밖으로 넘지 않는다', () => {
    open();
    enterFull();
    rail('explanation');
    drag(head(), [300, 170], [300, 420]);
    exitFull();
    const { top, height } = box('explanation');
    expect(top + height).toBeLessThanOrEqual(768);
  });

  it('집중 모드에서도 위 띠 아래에 놓는다', () => {
    open();
    rail('explanation');
    drag(head(), [300, 100], [300, 0]);
    expect(box('explanation').top).toBeGreaterThanOrEqual(48);
  });

  const follows = (first: Element, later: Element) =>
    Boolean(
      first.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING
    );
  const layer = (element: Element) =>
    element.className.split(' ').find((name) => name.startsWith('z-'));
  const windowFull = () => {
    fireEvent.click(screen.getByLabelText('해설 크게'));
    fireEvent.click(screen.getByLabelText('해설 전체 화면'));
    return screen.getByTestId('floating-explanation');
  };

  it('창 전체 화면은 확인 창과 같은 층이고 머리줄보다 뒤에 그려진다', () => {
    open();
    enterFull();
    rail('explanation');
    const win = windowFull();
    expect(win.className).toContain('z-(--z-layer-dialog)');
    expect(win.className).not.toContain('+1');
    expect(win.style.zIndex).toBe('');
    expect(follows(screen.getByTestId('edit-shell-header'), win)).toBe(true);
  });

  it('창 전체 화면 위로 확인 창이 온다(같은 층, body 뒤쪽)', () => {
    localStorage.removeItem(PAPER_FOCUS_KEY);
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[
          {
            id: 'explanation',
            label: '해설',
            content: (
              <Dialog>
                <Dialog.Trigger>정답 해설</Dialog.Trigger>
                <Dialog.Content>
                  <Dialog.Title>확인</Dialog.Title>
                </Dialog.Content>
              </Dialog>
            ),
          },
        ]}
      >
        <div data-testid="solve-problem">문제</div>
      </EditShell>
    );
    rail('explanation');
    const win = windowFull();
    fireEvent.click(screen.getByText('정답 해설'));
    const dialog = screen.getByRole('dialog');
    expect(win.contains(dialog)).toBe(false);
    expect(follows(win, dialog)).toBe(true);
    expect(layer(dialog)).toBe(layer(win));
  });

  it('집중 모드의 창 전체 화면도 확인 창과 같은 층이고 위 띠보다 뒤에 그려진다', () => {
    open();
    rail('explanation');
    const win = windowFull();
    expect(layer(win)).toBe('z-(--z-layer-dialog)');
    expect(follows(screen.getByTestId('focus-strip'), win)).toBe(true);
  });

  it.each([
    [
      'popover',
      <Popover
        key="popover"
        defaultOpen
      >
        <PopoverTrigger>열기</PopoverTrigger>
        <PopoverContent data-testid="above">내용</PopoverContent>
      </Popover>,
    ],
    [
      'select',
      <Select
        key="select"
        defaultOpen
      >
        <Select.Trigger />
        <Select.Content data-testid="above">
          <Select.Option value="a">가</Select.Option>
        </Select.Content>
      </Select>,
    ],
  ])('창 전체 화면 위로 %s 가 온다(같은 층, body 뒤쪽)', (_name, content) => {
    renderWithQuery(
      <EditShell
        rail={{ screen: 'solve' }}
        extraPanels={[{ id: 'explanation', label: '해설', content }]}
      >
        <div data-testid="solve-problem">문제</div>
      </EditShell>
    );
    fireEvent.click(screen.getByTestId('edit-rail-explanation'));
    const win = screen.getByTestId('floating-explanation');
    fireEvent.click(win.querySelector('[aria-label="해설 크게"]')!);
    fireEvent.click(win.querySelector('[aria-label="해설 전체 화면"]')!);
    const above = screen.getByTestId('above');
    expect(win.contains(above)).toBe(false);
    expect(follows(win, above)).toBe(true);
    expect(layer(above)).toBe(layer(win));
  });

  const savedWindow = (x: number, y = 100, height = 400) =>
    localStorage.setItem(
      DOCK_KEY,
      JSON.stringify({
        docked: [],
        floating: { explanation: { x, y, width: 440, height } },
        fullscreenId: null,
      })
    );
  const stored = () =>
    JSON.parse(localStorage.getItem(DOCK_KEY) ?? '{}').floating.explanation;

  it('좁은 폭에서 열기만 하면 넓은 화면에서 저장한 x 는 그대로고 보이는 자리만 당긴다', () => {
    savedWindow(1300);
    open();
    expect(left()).toBe(1024 - 440);
    expect(stored().x).toBe(1300);
  });

  it('좁은 폭에서 세로로만 옮기면 보이는 자리는 안에 남고 저장 x 는 그대로다', () => {
    savedWindow(1300);
    open();
    drag(head(), [700, 120], [700, 220]);
    expect(left()).toBe(1024 - 440);
    expect(stored()).toMatchObject({ x: 1300, y: 200 });
  });

  it('좁은 폭에서 직접 가로로 옮긴 자리는 저장된다', () => {
    savedWindow(1300);
    open();
    drag(head(), [700, 120], [500, 120]);
    expect(left()).toBe(1024 - 440 - 200);
    expect(stored().x).toBe(1024 - 440 - 200);
  });

  it.each(['{}', 'null'])(
    '거절: 저장된 배치가 %s 여도 화면이 뜬다',
    (saved) => {
      localStorage.setItem(DOCK_KEY, saved);
      open();
      rail('explanation');
      expect(screen.getByTestId('floating-explanation')).toBeInTheDocument();
    }
  );

  it('가로로 갔다가 누른 채 되돌아와도 창은 화면 안에 있고 보이는 x 가 저장된다', () => {
    savedWindow(1300);
    open();
    drag(head(), [700, 120], [690, 220], [700, 220]);
    expect(left()).toBe(1024 - 440);
    expect(stored().x).toBe(1024 - 440);
  });

  const corner = () => screen.getByLabelText('해설 se 방향으로 창 크기 조절');

  it('모서리를 세로로만 끌면 저장 x 는 그대로다', () => {
    savedWindow(1300);
    open();
    drag(corner(), [1000, 500], [1000, 560]);
    expect(left()).toBe(1024 - 440);
    expect(stored().x).toBe(1300);
  });

  it('모서리를 가로로 갔다가 되돌아와도 창은 화면 안에 있다', () => {
    savedWindow(1300);
    open();
    drag(corner(), [1000, 500], [960, 560], [1000, 560]);
    expect(left()).toBe(1024 - 440);
    expect(stored()).toMatchObject({ x: 1024 - 440, width: 440 });
  });

  const handle = (direction: string) =>
    screen.getByLabelText(`해설 ${direction} 방향으로 창 크기 조절`);
  const width = () =>
    parseInt(screen.getByTestId('floating-explanation').style.width, 10);

  it('되살린 창의 오른쪽을 늘리면 왼쪽 끝은 움직이지 않는다', () => {
    savedWindow(500);
    open();
    drag(handle('e'), [940, 400], [1140, 400]);
    expect([left(), width()]).toEqual([500, 640]);
    expect(stored()).toMatchObject({ x: 500, width: 640 });
  });

  it.each([
    ['최소 폭 280', 200, [200, 400], [500, 400], 360, 280],
    ['최대 폭 960', 1200, [1200, 400], [500, 400], 680, 960],
  ])(
    '거절: 왼쪽 손잡이가 %s 에 걸리면 오른쪽 끝은 그대로고 x 도 멈춘다',
    (_name, x, from, to, expectedX, expectedWidth) => {
      setSize(1920, 768);
      savedWindow(x);
      open();
      drag(handle('w'), from, to);
      expect([left(), width()]).toEqual([expectedX, expectedWidth]);
    }
  );

  it('왼쪽 손잡이로 갔다가 누른 채 되돌아오면 자리와 폭이 처음과 같다', () => {
    savedWindow(1300);
    open();
    drag(handle('w'), [584, 400], [400, 400], [584, 400]);
    expect([left(), width()]).toEqual([1024 - 440, 440]);
    expect(stored()).toMatchObject({ x: 1024 - 440, width: 440 });
  });

  it.each([
    ['최소 높이 240', [400, 100], [400, 400], { top: 260, height: 240 }, 100],
    ['최대 높이 900', [400, 900], [400, 200], { top: 400, height: 900 }, 900],
  ])(
    '거절: 위 손잡이가 %s 에 걸리면 아래 끝은 그대로고 y 도 멈춘다',
    (_name, from, to, expected, y) => {
      // 머리줄·아래 막대가 끼어들지 않게 평소 화면에서 본다.
      localStorage.removeItem(PAPER_FOCUS_KEY);
      setSize(1920, 1400);
      savedWindow(300, y);
      open();
      drag(handle('n'), from, to);
      expect(box('explanation')).toEqual(expected);
      expect(stored()).toMatchObject({ y: expected.top });
    }
  );

  it('위 손잡이가 전체 화면 머리줄에 걸리면 그 아래에서 멈추고 아래 끝은 그대로다', () => {
    savedWindow(300, 300, 300);
    open();
    enterFull();
    drag(handle('n'), [400, 300], [400, 0]);
    const { top, height } = box('explanation');
    // 보기 이름표 아래 끝 150 + 8
    expect(top).toBe(158);
    expect(top + height).toBe(600);
    expect(stored()).toMatchObject({ y: top, height });
  });

  /** 아래 막대에 눌려 보이는 높이가 160 인 창(y 522, 저장 y 600·높이 400). */
  const pressed = () => {
    savedWindow(300, 600, 400);
    open();
    enterFull();
    expect(box('explanation')).toEqual({ top: 522, height: 160 });
  };

  it.each(['nw', 'ne'])(
    '눌려 보이는 창의 %s 를 가로로만 끌면 y·높이는 그대로고 저장 값도 그대로다',
    (direction) => {
      pressed();
      drag(handle(direction), [400, 522], [380, 522]);
      expect(box('explanation')).toEqual({ top: 522, height: 160 });
      expect(stored()).toMatchObject({ y: 600, height: 400 });
    }
  );

  it('눌려 보이는 창의 위 손잡이를 10 올리면 10 만 늘고 아래 끝은 그대로다', () => {
    pressed();
    drag(handle('n'), [400, 522], [400, 512]);
    expect(box('explanation')).toEqual({ top: 512, height: 170 });
    expect(stored()).toMatchObject({ y: 512, height: 170 });
  });

  it.each([
    ['nw', '최소 폭 280', 200, [200, 400], [500, 400], 360, 280],
    ['nw', '최대 폭 960', 1200, [1200, 400], [500, 400], 680, 960],
    ['sw', '최소 폭 280', 200, [200, 400], [500, 400], 360, 280],
    ['sw', '최대 폭 960', 1200, [1200, 400], [500, 400], 680, 960],
  ])(
    '거절: %s 모서리가 %s 에 걸리면 오른쪽 끝은 그대로다',
    (direction, _name, x, from, to, expectedX, expectedWidth) => {
      setSize(1920, 768);
      savedWindow(x);
      open();
      drag(handle(direction), from, to);
      expect([left(), width()]).toEqual([expectedX, expectedWidth]);
    }
  );

  it.each([
    ['nw', '최소 높이 240', [400, 400], { top: 260, height: 240 }, 100],
    ['nw', '최대 높이 900', [400, -400], { top: 400, height: 900 }, 900],
    ['ne', '최소 높이 240', [400, 400], { top: 260, height: 240 }, 100],
    ['ne', '최대 높이 900', [400, -400], { top: 400, height: 900 }, 900],
  ])(
    '거절: %s 모서리가 %s 에 걸리면 아래 끝은 그대로다',
    (direction, _name, to, expected, y) => {
      localStorage.removeItem(PAPER_FOCUS_KEY);
      setSize(1920, 1400);
      savedWindow(300, y);
      open();
      drag(handle(direction), [400, 100], to);
      expect(box('explanation')).toEqual(expected);
    }
  );

  it('거절: 전체 화면이 아니면 해설 창 자리는 84 그대로다', () => {
    localStorage.removeItem(PAPER_FOCUS_KEY);
    open();
    rail('explanation');
    expect(box('explanation').top).toBe(84);
  });
});
