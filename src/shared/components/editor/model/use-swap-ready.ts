'use client';

import { type RefObject, useEffect, useState } from 'react';

const SWAP_TIMEOUT_MS = 5000;
// 본문 그림 노드만 기다린다. 링크 미리보기 카드의 그림은 늦게 읽혀(지연 로딩) 세지 않는다.
const BODY_IMAGE = '.resizable-image-wrapper img';

/**
 * 서버 본문을 편집기로 바꿔도 되는가. 편집기는 그림 노드를 늦게 그려 바로 바꾸면 글이 올라갔다 다시 밀린다.
 * 안 보이게 띄운 편집기의 그림이 다 읽히면 true. 못 읽는 그림이 있어도 5초 뒤에는 바꾼다.
 */
export const useSwapReady = (
  enabled: boolean,
  rootRef: RefObject<HTMLElement | null>
) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const startedAt = Date.now();
    let frame = 0;
    const check = () => {
      const root = rootRef.current;
      const body = root?.querySelector('[data-editor-body] .ProseMirror');
      const expected =
        root?.querySelectorAll(`[data-static-body] ${BODY_IMAGE}`).length ?? 0;
      const images = [...(body?.querySelectorAll(BODY_IMAGE) ?? [])];
      const loaded =
        body &&
        images.length >= expected &&
        images.every(
          (image) =>
            (image as HTMLImageElement).complete &&
            !image.classList.contains('hidden')
        );
      if (loaded || Date.now() - startedAt > SWAP_TIMEOUT_MS) setReady(true);
      else frame = requestAnimationFrame(check);
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [enabled, rootRef]);

  return ready;
};
