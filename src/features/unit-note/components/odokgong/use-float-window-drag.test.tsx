import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFloatWindowDrag } from './use-float-window-drag';

const size = { width: 340, height: 380 };

const Win = () => {
  const { pos, ref, startDrag } = useFloatWindowDrag();
  return (
    <section
      ref={(node) => {
        if (node)
          node.getBoundingClientRect = () =>
            ({ left: 900, top: 100, ...size }) as DOMRect;
        ref(node);
      }}
      data-testid="win"
      data-pos={pos ? `${pos.left},${pos.top}` : ''}
    >
      <div
        data-testid="grip"
        onPointerDown={startDrag}
      />
    </section>
  );
};

const fire = (target: Element | Window, type: string, x: number, y: number) =>
  fireEvent(
    target,
    new MouseEvent(type, { bubbles: true, clientX: x, clientY: y })
  );
const viewport = (width: number, height: number) => {
  for (const [key, value] of [
    ['innerWidth', width],
    ['innerHeight', height],
  ] as const)
    Object.defineProperty(window, key, { value, configurable: true });
};

describe('이어진 개념·자료 창 끌기(A128)', () => {
  beforeEach(() => {
    size.width = 340;
    size.height = 380;
    viewport(1440, 900);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      }
    );
  });

  it('T-A128 어느 쪽으로 끌어도 창 전체가 화면 안에 남는다', () => {
    render(<Win />);
    fire(screen.getByTestId('grip'), 'pointerdown', 910, 110);
    fire(window, 'pointermove', 9999, 9999);
    expect(screen.getByTestId('win').dataset.pos).toBe('1100,520');
    fire(window, 'pointermove', -9999, -9999);
    expect(screen.getByTestId('win').dataset.pos).toBe('0,0');
    fire(window, 'pointerup', 0, 0);
  });

  it('T-A128-NARROW 옮긴 자리는 1024 이상에서만 쓴다(세로로 돌리면 아래 시트 자리)', () => {
    render(<Win />);
    fire(screen.getByTestId('grip'), 'pointerdown', 910, 110);
    fire(window, 'pointermove', 1010, 210);
    fire(window, 'pointerup', 0, 0);
    viewport(820, 1180);
    fireEvent(window, new Event('resize'));
    expect(screen.getByTestId('win').dataset.pos).toBe('');
    viewport(1440, 900);
    fireEvent(window, new Event('resize'));
    expect(screen.getByTestId('win').dataset.pos).toBe('1000,200');
  });

  it('T-A128-RESIZE 옮긴 뒤 화면이 작아지면 다시 안으로 들어온다', () => {
    render(<Win />);
    fire(screen.getByTestId('grip'), 'pointerdown', 910, 110);
    fire(window, 'pointermove', 9999, 9999);
    fire(window, 'pointerup', 0, 0);
    viewport(1200, 800);
    fireEvent(window, new Event('resize'));
    expect(screen.getByTestId('win').dataset.pos).toBe('860,420');
  });

  it('T-A128-HEADER 3.1.11 앱 머리줄 뒤로는 끌려 들어가지 않는다', () => {
    const header = document.createElement('header');
    header.setAttribute('data-ink-top-bar', '');
    header.getBoundingClientRect = () =>
      ({ bottom: 56, height: 56 }) as DOMRect;
    const hidden = document.createElement('header');
    hidden.setAttribute('data-ink-top-bar', '');
    hidden.getBoundingClientRect = () => ({ bottom: 0, height: 0 }) as DOMRect;
    document.body.append(hidden, header);
    render(<Win />);
    fire(screen.getByTestId('grip'), 'pointerdown', 910, 110);
    fire(window, 'pointermove', -9999, -9999);
    expect(screen.getByTestId('win').dataset.pos).toBe('0,56');
    fire(window, 'pointerup', 0, 0);
    header.remove();
    hidden.remove();
  });
});
