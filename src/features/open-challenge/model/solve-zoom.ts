/** FDD SV6: 칸 하나를 전체로 볼 때 다른 칸은 접힌다. null 이면 원래 배치. */
export type ZoomPane = 'problem' | 'solution' | null;

export const paneHidden = (
  zoom: ZoomPane,
  pane: 'problem' | 'solution'
): boolean => zoom !== null && zoom !== pane;
