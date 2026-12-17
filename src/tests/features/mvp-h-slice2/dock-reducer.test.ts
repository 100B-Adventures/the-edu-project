import {
  createDockState,
  dockReducer,
} from '@/features/edit-shell/model/dock-reducer';
import { describe, expect, it } from 'vitest';

describe('MVP-H 조각 2 편집 셸 창 배치', () => {
  it('T-EDS-2 붙인 창을 떼고 크기를 제한하고 전체 화면에서 복원한다', () => {
    const opened = dockReducer(createDockState(), {
      type: 'OPEN',
      panelId: 'concept-note',
    });
    const floated = dockReducer(opened, {
      type: 'FLOAT',
      panelId: 'concept-note',
      x: 20,
      y: 30,
    });
    const resized = dockReducer(floated, {
      type: 'RESIZE',
      panelId: 'concept-note',
      width: 100,
      height: 2000,
    });
    const fullscreen = dockReducer(resized, {
      type: 'FULLSCREEN',
      panelId: 'concept-note',
    });

    expect(resized.floating['concept-note']).toMatchObject({
      width: 280,
      height: 900,
    });
    expect(fullscreen.fullscreenId).toBe('concept-note');
    expect(
      dockReducer(fullscreen, { type: 'RESTORE' }).fullscreenId
    ).toBeNull();
  });

  // 시안 solve.html 65·66·67·717 줄: min 은 제목줄만 남기고 big 은 넓게, 다시 누르면 원래대로.
  it('T-EDS-10 접기·크게는 토글이고 크게는 떠 있는 창 크기를 되돌린다', () => {
    const floated = dockReducer(
      dockReducer(createDockState(), { type: 'OPEN', panelId: 'ai-ask' }),
      { type: 'FLOAT', panelId: 'ai-ask', x: 0, y: 0 }
    );
    const collapsed = dockReducer(floated, {
      type: 'COLLAPSE',
      panelId: 'ai-ask',
    });
    expect(collapsed.collapsed).toEqual(['ai-ask']);
    expect(
      dockReducer(collapsed, { type: 'COLLAPSE', panelId: 'ai-ask' }).collapsed
    ).toEqual([]);

    const big = dockReducer(floated, {
      type: 'ENLARGE',
      panelId: 'ai-ask',
      width: 760,
      height: 720,
    });
    expect(big.floating['ai-ask']).toMatchObject({ width: 760, height: 720 });
    const back = dockReducer(big, {
      type: 'ENLARGE',
      panelId: 'ai-ask',
      width: 760,
      height: 720,
    });
    expect(back.floating['ai-ask']).toMatchObject({ width: 360, height: 480 });
    expect(Object.keys(back.enlarged ?? {})).toEqual([]);
  });

  it('T-EDS-10 붙은 창을 크게 하면 열 비중만 바뀌고 닫으면 접힘·크게가 풀린다', () => {
    const docked = dockReducer(createDockState(), {
      type: 'OPEN',
      panelId: 'ai-ask',
    });
    const enlarged = dockReducer(docked, {
      type: 'ENLARGE',
      panelId: 'ai-ask',
      width: 760,
      height: 720,
    });
    expect(Object.keys(enlarged.enlarged ?? {})).toEqual(['ai-ask']);
    const closed = dockReducer(
      dockReducer(enlarged, { type: 'COLLAPSE', panelId: 'ai-ask' }),
      { type: 'CLOSE', panelId: 'ai-ask' }
    );
    expect(closed.collapsed).toEqual([]);
    expect(Object.keys(closed.enlarged ?? {})).toEqual([]);
  });

  it('T-F1-A093 MOVE 는 떠 있는 창의 위치만 바꾸고 크기와 붙은 창은 그대로다', () => {
    const floated = dockReducer(createDockState(), {
      type: 'FLOAT',
      panelId: 'ai-ask',
      x: 100,
      y: 100,
    });
    const moved = dockReducer(floated, {
      type: 'MOVE',
      panelId: 'ai-ask',
      x: 240,
      y: 180,
    });
    expect(moved.floating['ai-ask']).toMatchObject({
      x: 240,
      y: 180,
      width: 360,
      height: 480,
    });
    // 거절: 떠 있지 않은 창은 옮겨지지 않는다
    expect(
      dockReducer(createDockState(), {
        type: 'MOVE',
        panelId: 'ai-ask',
        x: 1,
        y: 1,
      })
    ).toEqual(createDockState());
  });
});
