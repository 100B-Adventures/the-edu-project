import { renderHook } from '@testing-library/react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dockReducer } from './dock-reducer';
import { useFloatingDrag } from './use-floating-drag';

const floating = { x: 400, y: 100, width: 360, height: 300 };
const head = (target: Element = document.createElement('div')) =>
  ({ clientX: 500, clientY: 120, target }) as unknown as ReactPointerEvent<HTMLElement>;

describe('A093 떠 있는 창 머리 끌기(MOVE)', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 1440);
    vi.stubGlobal('innerHeight', 900);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('T-MOVE-1 dock-reducer MOVE 는 그 창의 x·y 만 바꾼다', () => {
    const state = { docked: [], floating: { explanation: floating } } as never;
    const next = dockReducer(state, {
      type: 'MOVE',
      panelId: 'explanation',
      x: 10,
      y: 20,
    });
    expect(next.floating.explanation).toEqual({ ...floating, x: 10, y: 20 });
    expect(
      dockReducer(state, { type: 'MOVE', panelId: 'none', x: 1, y: 1 })
    ).toBe(state);
  });

  it('T-MOVE-2 머리를 끌면 따라 움직이고 화면 밖으로는 나가지 않는다', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() =>
      useFloatingDrag({ explanation: floating }, dispatch)
    );
    result.current.beginMove('explanation', head());
    window.dispatchEvent(
      new MouseEvent('pointermove', { clientX: 600, clientY: 220 })
    );
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'MOVE',
      panelId: 'explanation',
      x: 500,
      y: 200,
    });
    window.dispatchEvent(
      new MouseEvent('pointermove', { clientX: 9999, clientY: -500 })
    );
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'MOVE',
      panelId: 'explanation',
      x: 1320,
      y: 0,
    });
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 600 }));
  });

  it('T-MOVE-3 머리 안의 단추를 누르면 끌지 않고, 1023 이하 폭에서도 끌지 않는다', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() =>
      useFloatingDrag({ explanation: floating }, dispatch)
    );
    const button = document.createElement('button');
    result.current.beginMove('explanation', head(button));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 600 }));
    expect(dispatch).not.toHaveBeenCalled();
    vi.stubGlobal('innerWidth', 800);
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 600 }));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('T-MOVE-4 1024 폭부터 끌린다(1023 은 안 끌림)', () => {
    const dispatch = vi.fn();
    vi.stubGlobal('innerWidth', 1023);
    const { result } = renderHook(() =>
      useFloatingDrag({ explanation: floating }, dispatch)
    );
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 600 }));
    expect(dispatch).not.toHaveBeenCalled();
    vi.stubGlobal('innerWidth', 1024);
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 600 }));
    expect(dispatch).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 600 }));
  });

  it('T-MOVE-5 놓은 뒤에는 움직여도 더 이동하지 않는다', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() =>
      useFloatingDrag({ explanation: floating }, dispatch)
    );
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 600 }));
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 600 }));
    dispatch.mockClear();
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 700 }));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('T-MOVE-6 오른쪽 끝 40px 안에 놓으면 오른쪽 칸에 붙고, 밖이면 안 붙는다', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() =>
      useFloatingDrag({ explanation: floating }, dispatch)
    );
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 1000 }));
    expect(dispatch).not.toHaveBeenCalledWith({
      type: 'DOCK',
      panelId: 'explanation',
    });
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 1401 }));
    expect(dispatch).toHaveBeenCalledWith({
      type: 'DOCK',
      panelId: 'explanation',
    });
    dispatch.mockClear();
    result.current.beginMove('explanation', head());
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 1400 }));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('T-MOVE-7 가로는 왼쪽 0 · 오른쪽 폭-120, 세로는 위 0 · 아래 높이-48 에서 멈춘다', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() =>
      useFloatingDrag({ explanation: floating }, dispatch)
    );
    result.current.beginMove('explanation', head());
    window.dispatchEvent(
      new MouseEvent('pointermove', { clientX: -999, clientY: 9999 })
    );
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'MOVE',
      panelId: 'explanation',
      x: 0,
      y: 852,
    });
    window.dispatchEvent(
      new MouseEvent('pointermove', { clientX: 9999, clientY: -999 })
    );
    expect(dispatch).toHaveBeenLastCalledWith({
      type: 'MOVE',
      panelId: 'explanation',
      x: 1320,
      y: 0,
    });
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 10 }));
  });
});
