/**
 * 쓰는 중에 화면을 돌리면 캔버스 자리와 폭이 바뀐다. 지금 자리를 읽고, 높이는 시작할 때의
 * 가로세로 비율로 맞춘다(획은 폭 비율로 함께 늘고 줄어 그려진다).
 */
export const liveStrokeRect = (
  canvas: HTMLCanvasElement | null,
  start: DOMRectReadOnly
): DOMRectReadOnly => {
  const live = canvas?.getBoundingClientRect();
  if (!live?.width) return start;
  return {
    left: live.left,
    top: live.top,
    width: live.width,
    height: (live.width * start.height) / start.width,
  } as DOMRectReadOnly;
};
