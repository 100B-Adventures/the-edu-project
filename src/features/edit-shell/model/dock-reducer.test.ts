import { describe, expect, it } from 'vitest';

import { bigWindowSize, dockReducer } from './dock-reducer';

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
