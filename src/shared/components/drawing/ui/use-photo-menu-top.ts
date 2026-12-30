import { type RefObject, useLayoutEffect, useState } from 'react';

import { PHOTO_MENU_PX, type PaperSize } from '../lib/photo-geometry';
import { visibleBand } from '../lib/visible-band';

const MENU_GAP_PX = 8;
const MENU_H_PX = 44;

/**
 * 빼기 메뉴의 top(사진 위쪽 기준 px). 사진 위 56px 이 보이면 위, 아니면 사진 아래,
 * 둘 다 화면 밖이면 보이는 띠 맨 위(사진 안)에 둔다. 스크롤·창 크기가 바뀌면 다시 잰다.
 */
export const usePhotoMenuTop = (
  paperRef: RefObject<HTMLElement | null>,
  paper: PaperSize,
  photo: { y: number; h: number }
) => {
  const [band, setBand] = useState({ top: 0, bottom: paper.h });
  const { w, h } = paper;
  useLayoutEffect(() => {
    const measure = () => {
      const el = paperRef.current;
      const next = el?.getBoundingClientRect().height
        ? visibleBand(el, { w, h })
        : { top: 0, bottom: h };
      setBand((prev) =>
        prev.top === next.top && prev.bottom === next.bottom ? prev : next
      );
    };
    measure();
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [paperRef, w, h]);

  if (photo.y - PHOTO_MENU_PX >= band.top) return -PHOTO_MENU_PX;
  if (photo.y + photo.h + MENU_GAP_PX + MENU_H_PX <= band.bottom)
    return photo.h + MENU_GAP_PX;
  if (band.top > 0 || band.bottom < paper.h)
    return Math.max(0, band.top + MENU_GAP_PX - photo.y);
  return photo.h + MENU_GAP_PX;
};
