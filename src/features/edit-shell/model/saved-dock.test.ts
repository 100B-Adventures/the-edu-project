import { describe, expect, it } from 'vitest';

import { createDockState } from './dock-reducer';
import { isRestored } from './restored-panels';
import { readSavedDock } from './saved-dock';
import { belowOverlay } from './use-overlay-inset';

const panel = { x: 200, y: 100, width: 440, height: 400 };
const inset = { top: 0, bottom: 768, maxY: 720, width: 1024 };

describe('저장된 창 배치 읽기', () => {
  it.each([{}, null, 3, 'x', []])('거절: %j 는 빈 배치로 읽는다', (saved) => {
    const state = readSavedDock(saved);
    expect(state.floating).toEqual({});
    expect(state.docked).toEqual([]);
  });

  it('거절: 숫자가 아닌 자리를 가진 창은 버린다', () => {
    const state = readSavedDock({
      docked: [],
      floating: {
        a: { ...panel, x: null },
        b: { ...panel, y: 'NaN' },
        c: null,
        d: panel,
      },
    });
    expect(Object.keys(state.floating)).toEqual(['d']);
  });

  it('저장한 자리는 읽을 때 바꾸지 않는다', () => {
    const state = readSavedDock({
      ...createDockState(),
      floating: { a: { ...panel, x: 1300 } },
    });
    expect(state.floating.a?.x).toBe(1300);
    expect(isRestored(state.floating.a!)).toBe(true);
  });

  it('거절: 크게 보기 전 값이 깨졌거나 뜬 창·붙은 창에 없으면 버린다', () => {
    const state = readSavedDock({
      docked: ['b'],
      floating: { a: panel, c: panel, d: panel },
      enlarged: {
        a: { ...panel, x: null },
        b: null,
        c: 'x',
        d: { ...panel, x: 1300 },
        gone: panel,
      },
    });
    expect(Object.keys(state.enlarged ?? {})).toEqual(['b', 'd']);
  });

  it('크게 보기 전 자리도 되살린 자리로 표시해 그릴 때 당긴다', () => {
    const state = readSavedDock({
      docked: [],
      floating: { a: panel },
      enlarged: { a: { ...panel, x: 1300 } },
    });
    const back = state.enlarged?.a;
    expect(back?.x).toBe(1300);
    expect(belowOverlay({ a: back! }, inset).a?.x).toBe(1024 - panel.width);
  });

  it('거절: 되살린 창이 아니면 그릴 때도 x 를 바꾸지 않는다(끌어서 걸쳐 둔 창)', () => {
    expect(belowOverlay({ a: { ...panel, x: 900 } }, inset).a?.x).toBe(900);
  });
});
