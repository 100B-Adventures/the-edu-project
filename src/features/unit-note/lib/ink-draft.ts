import {
  type PhotoObject,
  type Stroke,
  legacyPhotoObject,
} from '@/shared/components/drawing';
import { createId } from '@/shared/lib/create-id';

/** 자동 저장은 마지막 동작 2초 뒤 기기 초안으로만 남긴다(AC-85n, D2 A). 서버 판은 저장 단추가 만든다. */
export const INK_AUTOSAVE_MS = 2000;

/** 기기 초안에 담는 사진 개체: 저장 JSON 의 모양 + 화면에 바로 보일 그림(data URL). 기록(undo)은 담지 않는다. */
export type DraftPhotoObject = {
  id: string;
  mediaId: string | null;
  x: number;
  y: number;
  w: number;
  ar: number;
  dataUrl: string | null;
  legacy?: boolean;
};

export type DraftInk = {
  text?: string;
  title?: string;
  strokes: Stroke[];
  photos?: DraftPhotoObject[];
  paper?: { w: number; h: number } | null;
  savedAt?: string;
};

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** 사진 개체의 그림을 data URL 로 굳힌다. 읽을 수 없으면 null(mediaId 가 있으면 다시 열 때 보이는 주소로 되살린다). */
const photoDataUrl = async (photo: PhotoObject): Promise<string | null> => {
  if (!photo.src) return null;
  if (photo.src.startsWith('data:')) return photo.src;
  try {
    const response = await fetch(photo.src);
    return response.ok ? await blobToDataUrl(await response.blob()) : null;
  } catch {
    return null;
  }
};

export const photosToDraft = (photos: PhotoObject[]) =>
  Promise.all(
    photos.map(
      async (photo): Promise<DraftPhotoObject> => ({
        id: photo.id,
        mediaId: photo.mediaId,
        x: photo.x,
        y: photo.y,
        w: photo.w,
        ar: photo.ar,
        dataUrl: await photoDataUrl(photo),
        ...(photo.legacy ? { legacy: true } : {}),
      })
    )
  );

export const draftToPhotos = (list: DraftPhotoObject[] | undefined) =>
  (list ?? []).map(
    (photo): PhotoObject => ({
      id: photo.id,
      mediaId: photo.mediaId,
      x: photo.x,
      y: photo.y,
      w: photo.w,
      ar: photo.ar,
      ...(photo.dataUrl ? { src: photo.dataUrl } : {}),
      ...(photo.legacy ? { legacy: true } : {}),
    })
  );

/** 사진 그림의 가로·세로(px). 읽지 못하면 null. */
export const measureImage = (
  src: string
): Promise<{ width: number; height: number } | null> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () =>
      resolve({
        width: image.naturalWidth || image.width,
        height: image.naturalHeight || image.height,
      });
    image.onerror = () => resolve(null);
    image.src = src;
  });

/**
 * 옛 노트의 배경 한 장(paperPhoto data URL) → 사진 개체 하나(FDD §5.1 읽을 때 변환). 원본을 못 읽으면 null.
 * 다음 저장 때 올려 mediaId 를 받고 v2 로 쓴다.
 */
export const legacyPhotoToObject = async (
  dataUrl: string,
  strokes: Stroke[]
): Promise<PhotoObject | null> => {
  const size = await measureImage(dataUrl);
  if (!size || size.width <= 0 || size.height <= 0) return null;
  return legacyPhotoObject({
    dataUrl,
    ar: size.height / size.width,
    strokes,
    id: createId(),
  });
};

/** 사진 값이 바뀌었는가를 보는 표식(겹침 순서와 무관 — 고르기만으로는 달라지지 않는다). */
export const photoSignature = (photos: PhotoObject[]) =>
  photos
    .map((p) => `${p.id}:${p.x.toFixed(5)}:${p.y.toFixed(5)}:${p.w.toFixed(5)}`)
    .sort()
    .join('|');
