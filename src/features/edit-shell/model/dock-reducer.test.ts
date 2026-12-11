import { describe, expect, it } from 'vitest';

import { dockReducer } from './dock-reducer';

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
});
