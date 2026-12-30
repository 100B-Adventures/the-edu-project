import type { DockPanel } from './dock-reducer';

/**
 * 기기 저장에서 되살린 뒤 사용자가 가로로 옮기지 않은 창 자리. 그릴 때만 화면 안으로 당길 대상이다.
 * 저장 값에는 남기지 않는다(끌어서 오른쪽에 걸쳐 둔 창까지 당기지 않으려고 따로 적는다).
 */
const restored = new WeakSet<DockPanel>();

export const markRestored = (panel: DockPanel) => {
  restored.add(panel);
  return panel;
};

export const isRestored = (panel: DockPanel) => restored.has(panel);

/** 세로만 바뀐 새 자리는 되살린 표시를 이어받는다. */
export const keepRestored = (from: DockPanel, to: DockPanel) =>
  restored.has(from) && from.x === to.x ? markRestored(to) : to;
