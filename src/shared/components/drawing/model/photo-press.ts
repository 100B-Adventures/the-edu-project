/**
 * 사진 고르기 연결(AC-85i). 펜 끝은 사진을 고르지 않고, 마우스·손가락의 짧은 누름만 고른다.
 * hit 는 캔버스 안 0~1 좌표가 안 고른 사진 위인지 돌려준다.
 */
export type PhotoPointer = {
  hit: (nx: number, ny: number) => string | null;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/**
 * 사진을 고른 채 누를 때. 펜은 고르기만 풀고 그대로 쓴다(false).
 * 손가락·마우스는 푸는 누름이라 획도 지우기도 하지 않는다(true). 그 자리에 다른 사진이 있으면 그것을 고른다.
 */
export const releasePhotoOnPress = (
  event: PointerEvent,
  pointer: PhotoPointer | undefined
): boolean => {
  if (!pointer?.selected) return false;
  if (event.pointerType === 'pen') {
    pointer.onSelect(null);
    return false;
  }
  const bounds = (event.target as Element).getBoundingClientRect();
  pointer.onSelect(
    bounds.width && bounds.height
      ? pointer.hit(
          (event.clientX - bounds.left) / bounds.width,
          (event.clientY - bounds.top) / bounds.height
        )
      : null
  );
  return true;
};
