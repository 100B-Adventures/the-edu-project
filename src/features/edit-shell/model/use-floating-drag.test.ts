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
});
