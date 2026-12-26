import {
  type DockPanel,
  type DockState,
  createDockState,
} from './dock-reducer';
import { markRestored } from './restored-panels';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPanel = (value: unknown): value is DockPanel =>
  isObject(value) &&
  ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(value[key]));

const ids = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((id): id is string => typeof id === 'string')
    : [];

/**
 * 기기에 남은 배치를 읽는다. 모양이 아닌 값(빈 값·null·숫자가 아닌 자리)은 버린다.
 * 저장한 자리는 바꾸지 않는다. 좁은 화면에서 안으로 당기는 일은 그리는 단계(belowOverlay)가 한다.
 */
export const readSavedDock = (saved: unknown): DockState => {
  if (!isObject(saved)) return createDockState();
  const floating = Object.fromEntries(
    Object.entries(isObject(saved.floating) ? saved.floating : {})
      .filter((entry): entry is [string, DockPanel] => isPanel(entry[1]))
      .map(([panelId, panel]) => [panelId, markRestored(panel)])
  );
  const docked = ids(saved.docked);
  const enlarged = Object.fromEntries(
    Object.entries(isObject(saved.enlarged) ? saved.enlarged : {})
      .filter(
        (entry): entry is [string, DockPanel | null] =>
          (docked.includes(entry[0]) || entry[0] in floating) &&
          (entry[1] === null || isPanel(entry[1]))
      )
      .map(([panelId, panel]) => [panelId, panel && markRestored(panel)])
  );
  return {
    ...(saved as DockState),
    docked,
    collapsed: ids(saved.collapsed),
    enlarged,
    floating,
    fullscreenId:
      typeof saved.fullscreenId === 'string' && floating[saved.fullscreenId]
        ? saved.fullscreenId
        : null,
  };
};
