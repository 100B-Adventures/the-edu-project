/**
 * 본문(body)에 data 속성 하나를 세어 가며 켠다. 여럿이 켜면 모두 놓아야 꺼진다.
 * 사진을 고르거나 사진 알림이 떠 있는 동안 튜토리얼 카드를 가리는 데 쓴다(손잡이·알림을 가리지 않게).
 */
const counts = new Map<string, number>();

export const holdBodyFlag = (name: string): (() => void) => {
  if (typeof document === 'undefined') return () => {};
  const attr = `data-${name}`;
  counts.set(name, (counts.get(name) ?? 0) + 1);
  document.body.setAttribute(attr, 'true');
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (counts.get(name) ?? 1) - 1;
    counts.set(name, left);
    if (left <= 0) {
      counts.delete(name);
      document.body.removeAttribute(attr);
    }
  };
};

/** 사진 편집 중(사진 고름·사진 알림). 튜토리얼 카드가 이 값이 켜져 있으면 숨는다. */
export const PHOTO_EDITING_FLAG = 'note-photo-editing';
