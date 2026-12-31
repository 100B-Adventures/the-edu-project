import { useState } from 'react';

/**
 * 노트 보기에서 지금 보는 쪽. 들어올 때는 주소의 쪽(pageId)을 연다.
 * 같은 노트를 보는 중에 다른 핀 알림을 누르면 주소만 바뀌므로, 쪽이나 핀이 바뀌면 주소의 쪽으로 넘긴다.
 * 쪽이 같고 핀만 바뀐 경우도 있다(2쪽 핀으로 들어와 1쪽으로 넘긴 뒤 2쪽의 다른 핀).
 * 주소가 그대로면 사용자가 넘긴 쪽을 건드리지 않는다.
 */
export const useNotePageIndex = (
  pages: readonly { pageId: number }[],
  pageId?: number,
  pinId?: number
) => {
  const find = () => pages.findIndex((page) => page.pageId === pageId);
  const [index, setIndex] = useState(() => Math.max(0, find()));
  const asked = `${pageId}:${pinId}`;
  const [lastAsked, setLastAsked] = useState(asked);
  if (lastAsked !== asked) {
    setLastAsked(asked);
    const next = find();
    if (next >= 0) setIndex(next);
  }
  return [index, setIndex] as const;
};
