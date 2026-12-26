import {
  type PhotoObject,
  type Stroke,
  legacyPhotoObject,
} from '@/shared/components/drawing';
import { showBottomToast } from '@/shared/components/ui/bottom-toast';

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

export const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** 사진 하나·전체 초안에 담는 data URL 글자 수 상한(IndexedDB 쓰기 실패를 막으려는 안전선). */
export const DRAFT_PHOTO_MAX_CHARS = 3_000_000;
export const DRAFT_PHOTOS_TOTAL_MAX_CHARS = 8_000_000;

/** 사진 개체의 그림을 data URL 로 굳힌다. 읽을 수 없으면 null. */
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

/**
 * 기기 초안에 담을 사진 목록(FDD §5.2: 사진 바이트가 아니라 참조).
 * - 서버 판에서 읽어 온 사진(src 없음)은 mediaId 만 둔다. 다시 열면 보이는 주소(NB-23)로 받는다.
 * - 방금 올려 아직 저장 전인 사진(src 있음)과 아직 안 올린 옛 배경 사진은 쪽에 묶이기 전이라 보이는 주소가 없다.
 *   이것만 그림 바이트를 담되, 한 장 3MB·전체 8MB(글자 수)를 넘거나 읽을 수 없으면 mediaId 가 있어도 개체째 빼고 onTrim 으로 알린다
 *   (보이는 주소도 바이트도 없는 빈 사진 개체가 복원되지 않게).
 */
export const photosToDraft = async (
  photos: PhotoObject[],
  options: { onTrim?: (count: number) => void } = {}
): Promise<DraftPhotoObject[]> => {
  let total = 0;
  let trimmed = 0;
  const result: DraftPhotoObject[] = [];
  for (const photo of photos) {
    let dataUrl: string | null = null;
    if (photo.src) {
      // 서버 판 사진이 아니라(src 있음) 보이는 주소로 되살릴 수 없다. 바이트를 못 담으면 개체째 뺀다.
      dataUrl = await photoDataUrl(photo);
      if (
        !dataUrl ||
        dataUrl.length > DRAFT_PHOTO_MAX_CHARS ||
        total + dataUrl.length > DRAFT_PHOTOS_TOTAL_MAX_CHARS
      ) {
        trimmed += 1;
        continue;
      }
      total += dataUrl.length;
    } else if (!photo.mediaId) {
      continue;
    }
    result.push({
      id: photo.id,
      mediaId: photo.mediaId,
      x: photo.x,
      y: photo.y,
      w: photo.w,
      ar: photo.ar,
      dataUrl,
      ...(photo.legacy ? { legacy: true } : {}),
    });
  }
  if (trimmed > 0) options.onTrim?.(trimmed);
  return result;
};

/** 용량 때문에 초안에 못 담은 사진. 자리·크기·겹침 순서를 적어 둔다. */
export type LostPhoto = {
  id: string;
  legacy?: boolean;
  x?: number;
  y?: number;
  w?: number;
  ar?: number;
  index?: number;
};

export const lostPhotos = (
  shown: PhotoObject[],
  kept: DraftPhotoObject[]
): LostPhoto[] =>
  shown.flatMap(({ id, legacy, x, y, w, ar }, index) =>
    kept.some((photo) => photo.id === id)
      ? []
      : [{ id, legacy, x, y, w, ar, index }]
  );

/** 못 담은 사진 가운데 서버 판에 있는 것을 초안의 자리·크기·순서로 되살린다. */
export const restoreLostPhotos = (
  photos: PhotoObject[],
  lost: LostPhoto[] | undefined,
  saved: PhotoObject[]
): PhotoObject[] => {
  const result = [...photos];
  let missing = 0; // 서버 판에 없는 사진. 뒤 사진의 자리를 그만큼 당긴다.
  let unplaced = 0; // 자리를 안 적은 옛 초안. 적힌 순서대로 맨 아래에 깐다.
  // `lost` 는 겹침 순서대로 적혀 있다(lostPhotos).
  for (const entry of lost ?? []) {
    // 옛 배경은 서버 판에 아직 안 바뀐 채(legacy)일 수도, 다른 기기가 바꿔 저장했을 수도 있다.
    const found = saved.find(
      (photo) => photo.id === entry.id || (entry.legacy && photo.legacy)
    );
    if (!found) {
      missing += 1;
      continue;
    }
    const { x = found.x, y = found.y, w = found.w, ar = found.ar } = entry;
    const at = entry.index === undefined ? unplaced++ : entry.index - missing;
    result.splice(at, 0, { ...found, x, y, w, ar });
  }
  return result;
};

/** 옛 배경 한 장을 바꾼 개체의 id. 어느 기기에서 바꿔도 같아야 초안과 서버 판이 같은 사진으로 만난다. */
const LEGACY_PHOTO_ID = 'legacy-paper';

/** 기기 초안 저장이 실패했다(저장소가 막혔거나 가득 참). 조용히 넘기지 않고 알린다. 같은 알림은 하나만 뜬다. */
export const notifyDraftSaveFailed = () =>
  showBottomToast(
    '이 기기에 임시로 저장하지 못했어요. 저장 단추로 저장해 주세요.',
    { toastId: 'note-draft-save-failed' }
  );

/** 사진이 많아 일부가 초안에서 빠졌다. */
export const notifyDraftTrimmed = (count: number) =>
  showBottomToast(
    `사진 ${count}장은 초안에 못 담았어요. 저장 단추로 저장해 주세요.`,
    { toastId: 'note-draft-trimmed' }
  );

export const draftToPhotos = (list: DraftPhotoObject[] | undefined) =>
  (list ?? [])
    .filter((photo) => photo.mediaId || photo.dataUrl)
    .map(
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
    id: LEGACY_PHOTO_ID,
  });
};

/** 사진 값이 바뀌었는가를 보는 표식(겹침 순서와 무관 — 고르기만으로는 달라지지 않는다). */
export const photoSignature = (photos: PhotoObject[]) =>
  photos
    .map((p) => `${p.id}:${p.x.toFixed(5)}:${p.y.toFixed(5)}:${p.w.toFixed(5)}`)
    .sort()
    .join('|');
