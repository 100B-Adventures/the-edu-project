import { useInkDocument } from './use-ink-document';

/**
 * 획 목록 + 되돌리기·다시 하기. 한 기록 규칙은 useInkDocument 가 쥐고, 이 훅은 옛 호출처(DrawingPanel·풀이 패드)가
 * 그대로 쓰도록 같은 이름으로 내주는 얇은 호환 층이다(FDD §6.3).
 */
export function useStrokes() {
  return useInkDocument();
}
