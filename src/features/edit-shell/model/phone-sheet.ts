import { type DockState, dockReducer } from './dock-reducer';

/**
 * 1023 이하는 아래 시트 한 장이다(도구 줄로 열 때와 같다). 넓은 화면 배치를 이어받으면 맨 앞 창(떠 있는 창, 없으면 마지막에 붙인 창)만
 * 시트로 남긴다. 떠 있는 자리(x·y)를 그대로 두면 창이 화면 밖으로 나가 닫기를 못 누른다. 바꿀 것이 없으면 받은 값을 그대로 돌려준다.
 */
export const onePhoneSheet = (dock: DockState): DockState => {
  const floating = Object.keys(dock.floating);
  if (floating.length === 0 && dock.docked.length <= 1) return dock;
  const windows = [...dock.docked, ...floating];
  const front = windows[windows.length - 1]!;
  const only = windows
    .filter((panelId) => panelId !== front)
    .reduce(
      (state, panelId) => dockReducer(state, { type: 'CLOSE', panelId }),
      dock
    );
  return {
    ...dockReducer(only, { type: 'DOCK', panelId: front }),
    fullscreenId: null,
  };
};
