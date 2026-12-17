import { useState } from 'react';
import type { SyntheticEvent } from 'react';

/** 노트 사진으로 칠 최소 가로 픽셀. 이보다 작은 그림(48px 로고·1x1 자리표시)은 늘려 그리면 한 색 블록이라 글 요약 틀로 돌린다. */
export const MIN_NOTE_PHOTO_WIDTH = 100;

/**
 * 가림 사본 주소를 받아 쓸 수 있는 사진인지 판정한다. 너무 작은 그림이면 사진 칸을 비우고 글 요약을 보이게 한다.
 * 작다고 판정한 것은 그 주소 하나뿐이다(같은 자리에서 주소가 바뀌어도 새 주소는 다시 판정한다).
 */
export const useNotePhoto = (url: string | null | undefined) => {
  const [tinyUrl, setTinyUrl] = useState<string | null>(null);
  return {
    photo: url && url !== tinyUrl ? url : null,
    onLoad: (event: SyntheticEvent<HTMLImageElement>) => {
      if (url && event.currentTarget.naturalWidth < MIN_NOTE_PHOTO_WIDTH)
        setTinyUrl(url);
    },
  };
};
