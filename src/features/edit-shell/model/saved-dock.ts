import {
  type DockPanel,
  type DockState,
  createDockState,
} from './dock-reducer';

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
 * 넓은 화면에서 저장한 창을 좁은 화면에서 열면 닫기·접기가 화면 밖에 가므로, 되살릴 때만 창 전체가 들어오게 당긴다.
 */
export const readSavedDock = (
  saved: unknown,
  viewportWidth: number
): DockState => {
  if (!isObject(saved)) return createDockState();
  const floating = Object.fromEntries(
    Object.entries(isObject(saved.floating) ? saved.floating : {})
      .filter((entry): entry is [string, DockPanel] => isPanel(entry[1]))
      .map(([panelId, panel]) => [
        panelId,
        viewportWidth < 1024
          ? panel
          : {
              ...panel,
              x: Math.max(0, Math.min(panel.x, viewportWidth - panel.width)),
            },
      ])
  );
  return {
    ...(saved as DockState),
    docked: ids(saved.docked),
    collapsed: ids(saved.collapsed),
    enlarged: isObject(saved.enlarged)
      ? (saved.enlarged as DockState['enlarged'])
      : {},
    floating,
    fullscreenId:
      typeof saved.fullscreenId === 'string' && floating[saved.fullscreenId]
        ? saved.fullscreenId
        : null,
  };
};
