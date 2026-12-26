import type { PhotoObject, Stroke } from '../types';
import { MAX_PHOTOS, clampBox } from './photo-geometry';
import { strokesLayoutHeight } from './render-strokes';

/** 판 JSON 버전(FDD §5.1). 3.1.9 까지는 v 가 없고 배경 한 장을 `paperPhoto`(data URL)로 실었다. */
export const INK_DOCUMENT_VERSION = 2;

export type InkDocumentJson = {
  text: string;
  strokes: Stroke[];
  /** v2 사진 개체. mediaId 로 가리킨다(보이는 주소는 화면이 NB-23 으로 받는다). */
  photos: PhotoObject[];
  /** 저장 당시 종이 크기(px). 다른 폭에서 열 때 높이 비율을 복원한다. */
  paper: { w: number; h: number } | null;
  /** 옛 배경 한 장(data URL). photos 로 바꾸려면 legacyPhotoObject 를 쓴다. */
  legacyPhoto: string | null;
  /** 옛 배경 한 장을 사진 개체로 옮겨 다룬 판(그 뒤 판에도 이어진다). 서버가 쪽 그림을 감출지 이 표시로 정한다. */
  legacyPhotoMoved: boolean;
};

const num = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/** 판 JSON 의 사진 한 줄을 읽는다. 값이 깨졌으면 null(그 사진만 건너뛴다). */
const readPhoto = (raw: unknown): PhotoObject | null => {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.id !== 'string' || typeof p.mediaId !== 'string') return null;
  const ar = num(p.ar, 0);
  const w = num(p.w, 0);
  if (ar <= 0 || w <= 0) return null;
  return {
    id: p.id,
    mediaId: p.mediaId,
    x: num(p.x, 0),
    y: num(p.y, 0),
    w,
    ar,
  };
};

/** 서버·기기 초안에 저장된 판 JSON 을 읽는다(v2 와 옛 판 모두). 형식이 다르면 null. */
export const parseInkDocument = (
  raw: string | null | undefined
): InkDocumentJson | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const photos = Array.isArray(parsed.photos)
      ? parsed.photos
          .map(readPhoto)
          .filter((photo): photo is PhotoObject => photo !== null)
          .slice(0, MAX_PHOTOS)
      : [];
    const paper =
      parsed.paper && typeof parsed.paper === 'object'
        ? (parsed.paper as { w?: unknown; h?: unknown })
        : null;
    return {
      text: typeof parsed.text === 'string' ? parsed.text : '',
      strokes: Array.isArray(parsed.strokes)
        ? (parsed.strokes as Stroke[])
        : [],
      photos,
      paper:
        paper && num(paper.w, 0) > 0 && num(paper.h, 0) > 0
          ? { w: num(paper.w, 0), h: num(paper.h, 0) }
          : null,
      legacyPhoto:
        typeof parsed.paperPhoto === 'string' ? parsed.paperPhoto : null,
      legacyPhotoMoved: parsed.legacyPhotoMoved === true,
    };
  } catch {
    return null;
  }
};

/** 저장하는 판 JSON(v2). 사진은 id·mediaId·자리·크기·비율만 싣고 화면 값(src 등)은 싣지 않는다. */
export const serializeInkDocument = (doc: {
  text: string;
  strokes: Stroke[];
  photos: PhotoObject[];
  paper: { w: number; h: number };
  extra?: Record<string, unknown>;
}): string =>
  JSON.stringify({
    ...doc.extra,
    v: INK_DOCUMENT_VERSION,
    text: doc.text,
    strokes: doc.strokes,
    photos: doc.photos.map((photo, z) => ({
      id: photo.id,
      mediaId: photo.mediaId,
      x: photo.x,
      y: photo.y,
      w: photo.w,
      ar: photo.ar,
      z,
    })),
    paper: { w: Math.round(doc.paper.w), h: Math.round(doc.paper.h) },
    savedAt: new Date().toISOString(),
  });

/** 획이 모두 들어가는 종이 크기: 가장 넓은 layoutWidth 와 그 폭에서의 높이(없으면 종이 크기를 모른다). */
export const strokeLayout = (strokes: Stroke[]) => {
  const w = strokes.reduce((m, s) => Math.max(m, s.layoutWidth ?? 0), 0);
  const h = strokesLayoutHeight(strokes, w);
  return w > 0 && h > 0 ? { w, h } : null;
};

/**
 * 옛 배경 한 장 = 개체 하나(FDD §5.1 읽을 때 변환). 합성 그림과 같은 contain 맞춤이다:
 * (W, H) = 획의 layout 최댓값(없으면 export-image 와 같은 1000×1000), fit = min(1, (H/W) / ar).
 * 한 번도 안 올렸으므로 mediaId 는 null 이고 다음 저장 때 올려 v2 로 쓴다.
 */
export const legacyPhotoObject = (args: {
  dataUrl: string;
  ar: number;
  strokes: Stroke[];
  id: string;
}): PhotoObject => {
  const layout = strokeLayout(args.strokes) ?? { w: 1000, h: 1000 };
  const fit = Math.min(1, layout.h / layout.w / args.ar);
  const box = clampBox(
    {
      w: fit,
      x: (1 - fit) / 2,
      y: (layout.h / layout.w - fit * args.ar) / 2,
    },
    args.ar,
    layout
  );
  return {
    id: args.id,
    mediaId: null,
    ...box,
    ar: args.ar,
    src: args.dataUrl,
    legacy: true,
  };
};
