/**
 * 풀이노트 버전에 저장된 손글씨가 있어서 획 파일(.gz)을 받아 와야 하는가.
 * 획 수가 0 이거나 주소가 비어 있으면 받아 올 것이 없으니 요청을 보내지 않는다(쓸데없는 R2 요청 방지).
 * strokeCount 를 모르면(옛 응답) 주소가 있을 때 받아 온다.
 */
export const hasStoredStrokes = (
  strokeCount: number | null | undefined,
  strokesUrl: string | null | undefined
): boolean => {
  if (strokeCount === 0) return false;
  return Boolean(strokesUrl);
};
