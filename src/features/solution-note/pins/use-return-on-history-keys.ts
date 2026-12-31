import { useEffect, useRef } from 'react';

/**
 * 고치기 전 풀이를 보는 동안의 되돌리기·다시 하기 자판(Ctrl/Cmd+Z, Ctrl+Y). 숨은 필기판의 획을 바꾸지 않고
 * 지금 풀이로 돌아오기만 한다. 필기판은 window 에서 듣기 때문에 document 에서 먼저 잡는다.
 */
export const useReturnOnHistoryKeys = (
  active: boolean,
  onReturn: (() => void) | undefined
) => {
  const returnRef = useRef(onReturn);
  returnRef.current = onReturn;
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (!['z', 'y'].includes(event.key.toLowerCase())) return;
      const target = event.target as HTMLElement;
      if (target.closest?.('input, textarea, [contenteditable="true"]')) return;
      event.preventDefault();
      event.stopPropagation();
      returnRef.current?.();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [active]);
};
