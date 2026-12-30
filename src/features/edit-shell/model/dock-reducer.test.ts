import { describe, expect, it } from 'vitest';

import { bigWindowSize, createDockState, dockReducer } from './dock-reducer';

describe('해설 창 크게 (A104)', () => {
  it('T-DOCK-BIG-1 크게 하면 창이 화면 안(오른쪽·아래 8px 여유)에 들어온다', () => {
    const state = {
      docked: [],
      floating: {
        explanation: { x: 640, y: 500, width: 360, height: 300 },
      },
    } as never;
    const next = dockReducer(state, {
      type: 'ENLARGE',
      panelId: 'explanation',
      width: 716,
      height: 600,
      viewport: { width: 1024, height: 768 },
    });
    const win = next.floating.explanation;
    if (!win) throw new Error('해설 창이 사라졌어요');
    expect(win.x + win.width).toBeLessThanOrEqual(1024 - 8);
    expect(win.y + win.height).toBeLessThanOrEqual(768 - 8);
    expect(win.x).toBeGreaterThanOrEqual(8);
    expect(win.y).toBeGreaterThanOrEqual(8);
  });

  it.each([
    [390, 844, { x: 100, y: 300, width: 300, height: 400 }],
    [1024, 768, { x: 640, y: 500, width: 360, height: 300 }],
    [1280, 800, { x: 700, y: 120, width: 460, height: 560 }],
  ])(
    'T-DOCK-BIG-W%i 폭 %i 에서 크게 하면 창이 커지고 화면 안에 있다, 한 번 더 누르면 처음으로 돌아온다',
    (width, height, start) => {
      const view = { width, height };
      const state = { docked: [], floating: { explanation: start } } as never;
      const big = dockReducer(state, {
        type: 'ENLARGE',
        panelId: 'explanation',
        ...bigWindowSize(view),
      });
      const win = big.floating.explanation;
      if (!win) throw new Error('해설 창이 사라졌어요');
      expect(win.width).toBeGreaterThan(start.width);
      expect(win.height).toBeGreaterThanOrEqual(Math.min(start.height, 240));
      expect(win.x).toBeGreaterThanOrEqual(8);
      expect(win.y).toBeGreaterThanOrEqual(8);
      expect(win.x + win.width).toBeLessThanOrEqual(width - 8);
      expect(win.y + win.height).toBeLessThanOrEqual(height - 8);
      const back = dockReducer(big, {
        type: 'ENLARGE',
        panelId: 'explanation',
        ...bigWindowSize(view),
      });
      expect(back.floating.explanation).toEqual(start);
    }
  );
});

describe('이미 뜬 창 다시 열기', () => {
  const floating = { x: 100, y: 100, width: 360, height: 480 };

  it.each(['explanation', 'concept-note'])(
    'T-DOCK-OPEN-1 떠 있는 %s 창을 열면 고정 칸에 또 넣지 않는다',
    (panelId) => {
      const state = {
        docked: [],
        floating: { [panelId]: floating },
        fullscreenId: null,
      };
      const next = dockReducer(state, { type: 'OPEN', panelId });
      expect(next.docked).toEqual([]);
      expect(next.floating[panelId]).toEqual(floating);
    }
  );

  it.each([
    ['떠 있는', [] as string[], { explanation: floating }],
    ['붙어 있는', ['explanation'], {}],
  ])('T-DOCK-OPEN-2 접힌 %s 창을 열면 펼친다', (_, docked, floats) => {
    const state = {
      docked,
      floating: floats,
      fullscreenId: null,
      collapsed: ['explanation', 'other'],
    };
    const next = dockReducer(state, { type: 'OPEN', panelId: 'explanation' });
    expect(next.collapsed).toEqual(['other']);
  });
});

describe('저장된 배치 불러오기', () => {
  it('T-DOCK-REPLACE 두 칸에 모두 저장된 창은 떠 있는 쪽만 남긴다', () => {
    const win = { x: 1, y: 1, width: 360, height: 480 };
    const next = dockReducer(createDockState(), {
      type: 'REPLACE',
      state: {
        docked: ['explanation', 'ref'],
        floating: { explanation: win },
        fullscreenId: null,
      },
    });
    expect(next.docked).toEqual(['ref']);
    expect(next.floating.explanation).toEqual(win);
  });
});
