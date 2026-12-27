import { useReducer, useState } from 'react';

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createDockState, dockReducer } from './dock-reducer';
import type { RailFold } from './rail-config';
import { belowOverlay } from './use-overlay-inset';
import { DOCK_KEY, useShellPersistence } from './use-shell-persistence';

const PANEL = 'note';

const setWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
  });
};

const resizeTo = (width: number) =>
  act(() => {
    setWidth(width);
    window.dispatchEvent(new Event('resize'));
  });

const useHarness = () => {
  const [dock, dispatch] = useReducer(dockReducer, undefined, createDockState);
  const [view, setView] = useState<'paper'>('paper');
  const [railFold, setRailFold] = useState<RailFold>('open');
  useShellPersistence({
    viewStorageKey: 'test.view',
    view,
    setView: setView as never,
    dock,
    dispatch,
    railFold,
    setRailFold,
    railTouched: { current: false },
  });
  return { dock, dispatch };
};

/** 화면에 그려지는 x (저장 값이 아니라 보이는 자리). */
const shownX = (dock: ReturnType<typeof useHarness>['dock']) =>
  belowOverlay(dock.floating, {
    top: 0,
    bottom: 768,
    maxY: 720,
    width: window.innerWidth,
  })[PANEL]!.x;

describe('창을 띄운 채 새로고침 없이 폭을 줄인다', () => {
  beforeEach(() => {
    localStorage.clear();
    setWidth(1440);
  });
  afterEach(() => setWidth(1024));

  it('T-DOCK-NARROW 1440→1024 에서 창이 화면 안으로 들어오고, 다시 넓히면 원래 자리다', () => {
    const { result } = renderHook(useHarness);
    act(() =>
      result.current.dispatch({
        type: 'FLOAT',
        panelId: PANEL,
        x: 1000,
        y: 120,
      })
    );
    expect(shownX(result.current.dock)).toBe(1000);

    resizeTo(1024);
    expect(shownX(result.current.dock)).toBe(1024 - 360);
    expect(JSON.parse(localStorage.getItem(DOCK_KEY)!).floating[PANEL].x).toBe(
      1000
    );

    resizeTo(1440);
    expect(shownX(result.current.dock)).toBe(1000);
  });

  it('T-DOCK-WIDEN 넓히기만 하면 걸쳐 둔 창을 당기지 않는다', () => {
    const { result } = renderHook(useHarness);
    act(() =>
      result.current.dispatch({
        type: 'FLOAT',
        panelId: PANEL,
        x: 1300,
        y: 120,
      })
    );
    resizeTo(1600);
    expect(shownX(result.current.dock)).toBe(1300);
  });
});
