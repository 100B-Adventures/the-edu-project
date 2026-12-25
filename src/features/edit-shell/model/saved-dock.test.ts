import { describe, expect, it } from 'vitest';

import { createDockState } from './dock-reducer';
import { readSavedDock } from './saved-dock';

const panel = { x: 200, y: 100, width: 440, height: 400 };

describe('저장된 창 배치 읽기', () => {
  it.each([{}, null, 3, 'x', []])('거절: %j 는 빈 배치로 읽는다', (saved) => {
    const state = readSavedDock(saved, 1440);
    expect(state.floating).toEqual({});
    expect(state.docked).toEqual([]);
  });

  it('거절: 숫자가 아닌 자리를 가진 창은 버린다', () => {
    const state = readSavedDock(
      {
        docked: [],
        floating: {
          a: { ...panel, x: null },
          b: { ...panel, y: 'NaN' },
          c: null,
          d: panel,
        },
      },
      1440
    );
    expect(Object.keys(state.floating)).toEqual(['d']);
  });

  it('넓은 화면에서 저장한 x 는 좁은 화면에서 창 전체가 들어오게 당긴다', () => {
    const saved = {
      ...createDockState(),
      floating: { a: { ...panel, x: 1300 } },
    };
    expect(readSavedDock(saved, 1024).floating.a?.x).toBe(1024 - panel.width);
    expect(readSavedDock(saved, 1920).floating.a?.x).toBe(1300);
    expect(readSavedDock(saved, 390).floating.a?.x).toBe(1300);
  });
});
