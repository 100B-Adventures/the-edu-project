import type { PhotoBox, PhotoObject } from '../types';

/** 한 쪽에 붙일 수 있는 사진 수(AC-85h). */
export const MAX_PHOTOS = 10;
/** 붙일 때 폭 = 종이 폭의 이 비율(AC-85h). */
export const PHOTO_ATTACH_RATIO = 0.6;
/** 크기를 줄일 수 있는 가장 작은 폭(px, AC-85k). */
export const MIN_PHOTO_PX = 80;
/** 같은 자리에 또 붙이면 아래로 비켜 붙는 거리(px, AC-85h). */
export const PHOTO_STAGGER_PX = 24;
/** 고른 사진의 빼기 메뉴가 사진 위에 서는 데 필요한 높이. */
export const PHOTO_MENU_PX = 56;
/** 모서리 손잡이 누르는 자리(px). 아래 손잡이가 막대에 안 겹치게 절반을 비운다. */
export const PHOTO_HANDLE_HIT_PX = 44;
const PHOTO_HANDLE_PX = PHOTO_HANDLE_HIT_PX / 2;
/** 띠가 아주 좁아도 사진 높이를 이보다 작게 맞추지 않는다(그 아래는 스크롤해서 본다). */
const PHOTO_FIT_MIN_PX = 160;
/** 화살표 키 한 번 · Shift+화살표 한 번에 옮기는 거리(px, AC-85j). */
export const NUDGE_PX = 8;
export const NUDGE_BIG_PX = 40;

export type PaperSize = { w: number; h: number };
export type PhotoHandle = 'nw' | 'ne' | 'sw' | 'se';

/** 사진 높이(종이 폭 W 의 비율). */
export const photoHeightRatio = (box: PhotoBox, ar: number) => box.w * ar;

/** 화면 px 직사각형. */
export const photoRect = (
  photo: PhotoBox & { ar: number },
  paper: PaperSize
) => ({
  x: photo.x * paper.w,
  y: photo.y * paper.w,
  w: photo.w * paper.w,
  h: photo.w * photo.ar * paper.w,
});

/** 폭의 가장 작은 값(비율). 종이가 80px 보다 좁으면 종이 폭이 곧 최소다. */
const minWidthRatio = (paper: PaperSize) =>
  Math.min(1, MIN_PHOTO_PX / Math.max(1, paper.w));

/** 사진이 종이에 들어가는 가장 큰 폭(비율): 종이 폭과 종이 높이 둘 다 넘지 않는다. */
const maxWidthRatio = (ar: number, paper: PaperSize) =>
  Math.max(
    minWidthRatio(paper),
    Math.min(1, paper.h / paper.w / Math.max(ar, 0.0001))
  );

/**
 * 크기 80px~종이 폭, 위치는 종이 안(AC-85j·85k). 값은 모두 종이 폭 W 에 대한 비율이라
 * 폭이 다른 화면에서 80px 가 다른 비율이 되므로 고르는 화면의 W 로 환산해 clamp 한다.
 */
export const clampBox = (
  box: PhotoBox,
  ar: number,
  paper: PaperSize
): PhotoBox => {
  const w = Math.min(
    maxWidthRatio(ar, paper),
    Math.max(minWidthRatio(paper), box.w)
  );
  const maxX = Math.max(0, 1 - w);
  const maxY = Math.max(0, paper.h / paper.w - w * ar);
  return {
    w,
    x: Math.min(maxX, Math.max(0, box.x)),
    y: Math.min(maxY, Math.max(0, box.y)),
  };
};

export type VisibleBand = { top: number; bottom: number };

/**
 * 붙일 때의 자리(AC-85h): 지금 보이는 종이 영역의 가운데, 폭 = 종이 폭의 60%(원본 폭보다 키우지 않되 80px 보다 작게 붙이지 않음).
 * 바로 앞 사진이 같은 자리에 있으면 아래로 24px 비켜 붙는다.
 */
export const attachBox = (args: {
  ar: number;
  naturalWidth: number;
  paper: PaperSize;
  visible: VisibleBand;
  existing: PhotoObject[];
}): PhotoBox => {
  const { ar, naturalWidth, paper, visible, existing } = args;
  // 60% 크기가 보이는 띠에 빼기 메뉴·아래 손잡이까지 안 들어가면 줄인다. 크기는 띠·비율에 따라 끊김 없이 변한다.
  const fitPx =
    Math.max(
      visible.bottom - visible.top - PHOTO_MENU_PX - PHOTO_HANDLE_PX,
      PHOTO_FIT_MIN_PX
    ) / Math.max(ar, 0.01);
  const wPx = Math.max(
    MIN_PHOTO_PX,
    Math.min(PHOTO_ATTACH_RATIO * paper.w, naturalWidth, fitPx)
  );
  const w = wPx / paper.w;
  const hPx = wPx * ar;
  // 띠의 가운데. 위에 메뉴 자리가 모자라면, 아래가 넘치지 않는 만큼 내린다.
  const topPx = Math.max(
    (visible.top + visible.bottom - hPx) / 2,
    Math.min(
      visible.top + PHOTO_MENU_PX,
      visible.bottom - PHOTO_HANDLE_PX - hPx
    )
  );
  let box: PhotoBox = { w, x: (1 - w) / 2, y: topPx / paper.w };
  box = clampBox(box, ar, paper);
  const stagger = PHOTO_STAGGER_PX / paper.w;
  const same = (a: PhotoBox, b: PhotoBox) =>
    Math.abs(a.x - b.x) * paper.w < 1 && Math.abs(a.y - b.y) * paper.w < 1;
  const last = existing[existing.length - 1];
  if (last && same(last, box)) {
    for (let i = 0; i < MAX_PHOTOS; i++) {
      box = clampBox({ ...box, y: box.y + stagger }, ar, paper);
      if (!existing.some((photo) => same(photo, box))) break;
    }
  }
  return box;
};

/** 이동(AC-85j): 손을 따라 dx·dy(px) 만큼, 종이 가장자리에서 멈춘다. */
export const moveBox = (
  start: PhotoBox,
  ar: number,
  dx: number,
  dy: number,
  paper: PaperSize
): PhotoBox =>
  clampBox(
    { ...start, x: start.x + dx / paper.w, y: start.y + dy / paper.w },
    ar,
    paper
  );

/**
 * 크기(AC-85k): 모서리 손잡이로 반대쪽 모서리를 고정한 채 원본 비율을 지키며 바뀐다.
 * 폭은 80px~종이 폭(종이에 들어가는 만큼). 한계에 닿아 종이 밖으로 나가게 되면 사진을 종이 안으로 밀어 넣는다.
 */
export const resizeBox = (
  start: PhotoBox,
  ar: number,
  handle: PhotoHandle,
  dx: number,
  dy: number,
  paper: PaperSize
): PhotoBox => {
  const east = handle.includes('e');
  const south = handle.includes('s');
  // 대각선 방향의 끌림을 폭 변화로 바꾼다: 가로 변화와 (세로 변화 ÷ ar) 중 큰 쪽을 따른다.
  const byX = east ? dx : -dx;
  const byY = (south ? dy : -dy) / Math.max(ar, 0.0001);
  const delta = Math.abs(byX) >= Math.abs(byY) ? byX : byY;
  const wanted = start.w + delta / paper.w;
  const w = Math.min(
    maxWidthRatio(ar, paper),
    Math.max(minWidthRatio(paper), wanted)
  );
  const right = start.x + start.w;
  const bottom = start.y + start.w * ar;
  const x = east ? start.x : right - w;
  const y = south ? start.y : bottom - w * ar;
  return clampBox({ x, y, w }, ar, paper);
};

/** 두 손가락 벌리기: 가운데를 고정한 채 원본 비율로 키우거나 줄인다(크기·자리 한계는 손잡이와 같다). */
export const pinchBox = (
  start: PhotoBox,
  ar: number,
  scale: number,
  paper: PaperSize
): PhotoBox => {
  const w = Math.min(
    maxWidthRatio(ar, paper),
    Math.max(minWidthRatio(paper), start.w * scale)
  );
  return clampBox(
    {
      w,
      x: start.x + (start.w - w) / 2,
      y: start.y + ((start.w - w) * ar) / 2,
    },
    ar,
    paper
  );
};

/** 점(px)이 있는 가장 위의 사진 id(겹치면 목록 뒤쪽 = 위). 없으면 null. */
export const hitPhoto = (
  photos: PhotoObject[],
  px: number,
  py: number,
  paper: PaperSize
): string | null => {
  for (let i = photos.length - 1; i >= 0; i--) {
    const photo = photos[i]!;
    const r = photoRect(photo, paper);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h)
      return photo.id;
  }
  return null;
};

export const sameBox = (a: PhotoBox, b: PhotoBox, epsilon = 1e-6) =>
  Math.abs(a.x - b.x) < epsilon &&
  Math.abs(a.y - b.y) < epsilon &&
  Math.abs(a.w - b.w) < epsilon;

/** 사진들이 차지하는 가장 아래(종이 폭 W 의 비율). 종이 높이가 이보다 작으면 늘려야 한다. */
export const photosBottom = (photos: PhotoObject[]) =>
  photos.reduce((max, p) => Math.max(max, p.y + p.w * p.ar), 0);
