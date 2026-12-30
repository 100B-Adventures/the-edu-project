import type {
  HandwritingRef,
  StrokesPayload,
  UploadHandwritingInput,
} from '@/entities/handwriting/types';
import { api } from '@/shared/api';
import { exportInkToBlob } from '@/shared/components/drawing';
import type { Stroke } from '@/shared/components/drawing';
import type { PhotoObject } from '@/shared/components/drawing';
import { loadPhotoBitmap } from '@/shared/components/drawing/lib/load-photo-image';
import { normalizeStrokes } from '@/shared/components/drawing/lib/normalize-strokes';
import { strokesLayoutHeight } from '@/shared/components/drawing/lib/render-strokes';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import { timeoutSignal, withTimeout } from '@/shared/lib/with-timeout';
import type { AxiosRequestConfig } from 'axios';

import { appendPhotosToInk } from './append-photos';

/** 획 JSON 스키마 버전. 바꾸면 서버 저장분과 호환이 깨지므로 새 번호를 만든다. */
export const STROKES_SCHEMA_VERSION = 1;
/** 사진 개체 메타(photos)가 실린 판. 사진이 없는 판은 1 그대로라 옛 읽는 쪽이 영향받지 않는다(FDD §5.1). */
export const PHOTOS_SCHEMA_VERSION = 2;
const DEFAULT_LAYOUT_WIDTH = 1024;
const DEFAULT_LAYOUT_HEIGHT = 1400;

type PresignItem = {
  id: number;
  mediaId: string;
  uploadUrl: string;
  headers: Record<string, string>;
};

type PresignResponse = { data: { mediaAssetList: PresignItem[] } };

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

export const sha256Hex = async (data: Blob): Promise<string> => {
  // Uint8Array 로 감싸 넘긴다. 브라우저에서는 같은 결과지만, Blob 이 다른 실행 환경(jsdom 등)의
  // ArrayBuffer 를 돌려줘도 digest 가 받는다.
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new Uint8Array(await data.arrayBuffer())
  );
  return toHex(digest);
};

const gzipText = async (text: string): Promise<Blob> => {
  const stream = new Blob([text])
    .stream()
    .pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
};

export const resolveLayout = (strokes: Stroke[]) => {
  const width = strokes.reduce(
    (max, stroke) => Math.max(max, stroke.layoutWidth ?? 0),
    0
  );
  const height = strokesLayoutHeight(strokes, width);
  return {
    layoutWidth: width > 0 ? Math.round(width) : DEFAULT_LAYOUT_WIDTH,
    layoutHeight: height > 0 ? Math.round(height) : DEFAULT_LAYOUT_HEIGHT,
  };
};

/** 올린 사진(mediaId 있음)만 판에 싣는다. 값은 좌표·크기·겹침 순서뿐이고 고른 표시·임시 주소·바이트는 없다. */
export const buildStrokesPayload = (
  strokes: Stroke[],
  photos: PhotoObject[] = []
): StrokesPayload => {
  const stored = photos.flatMap((photo, z) =>
    photo.mediaId
      ? [
          {
            id: photo.id,
            mediaId: photo.mediaId,
            x: photo.x,
            y: photo.y,
            w: photo.w,
            ar: photo.ar,
            z,
          },
        ]
      : []
  );
  return {
    schemaVersion:
      stored.length > 0 ? PHOTOS_SCHEMA_VERSION : STROKES_SCHEMA_VERSION,
    ...resolveLayout(strokes),
    strokes,
    ...(stored.length > 0 ? { photos: stored } : {}),
  };
};

const putObject = async (item: PresignItem, body: Blob) => {
  const response = await fetch(item.uploadUrl, {
    method: 'PUT',
    headers: item.headers,
    body,
    signal: timeoutSignal(45_000),
  });
  if (!response.ok) {
    throw new Error('손필기 업로드에 실패했어요.');
  }
};

/** 배경 사진을 긴 변 1600px 이하 JPEG data URL 로 줄인다. 환경이 못 하면 null(배경은 PNG 에만 남는다). */
const BACKGROUND_MAX_EDGE = 1600;
const photoToDataUrl = async (
  photo: Blob,
  maxEdge: number = BACKGROUND_MAX_EDGE,
  quality = 0.82
): Promise<string | null> => {
  try {
    const bitmap = await createImageBitmap(photo);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  }
};

type ResolvedBackground = {
  image: ImageBitmap | undefined;
  /** 획 객체에 실어 다음 판이 이어 받을 배경. */
  dataUrl: string | null;
};

/** 새 종이 사진이 있으면 그것, 없으면 이전 판의 배경을 쓴다. */
const resolveBackground = async (
  paperPhoto?: File | null,
  baseBackground?: string | null
): Promise<ResolvedBackground> => {
  if (paperPhoto) {
    return {
      image: await createImageBitmap(paperPhoto),
      dataUrl: await photoToDataUrl(paperPhoto),
    };
  }
  if (baseBackground) {
    const blob = await (await fetch(baseBackground)).blob();
    return { image: await createImageBitmap(blob), dataUrl: baseBackground };
  }
  return { image: undefined, dataUrl: null };
};

/** 올릴 PNG 한 장. 종이 노트 사진이 있으면 필기 아래에 이어 붙인다(획이 없으면 사진만). */
const composePng = async (
  strokes: Stroke[],
  photoImages: Parameters<typeof exportInkToBlob>[1],
  layout: ReturnType<typeof resolveLayout>,
  backgroundImage: ResolvedBackground['image'],
  appendPhotos: File[]
) => {
  const ink = () =>
    exportInkToBlob(
      strokes,
      photoImages,
      { w: layout.layoutWidth, h: layout.layoutHeight },
      { backgroundImage }
    );
  if (appendPhotos.length === 0) return ink();
  return appendPhotosToInk(strokes.length ? await ink() : null, appendPhotos);
};

/** 자기 안내문이 있는 화면만 켠다. 켜면 5xx 공통 토스트를 띄우지 않는다. 기본은 토스트를 띄운다. */
export type QuietOption = { quietErrors?: boolean };

const quietConfig = (quiet?: boolean) =>
  quiet
    ? ({ ...OWN_NOTICE, suppressGlobalErrorToast: true } as AxiosRequestConfig)
    : undefined;

/** 동의 없이 PNG 한 장만 올린다. 획 좌표는 만들지도 올리지도 않는다. */
const uploadPngOnly = async (
  strokes: Stroke[],
  paperPhoto?: File | null,
  baseBackground?: string | null,
  photos: PhotoObject[] = [],
  appendPhotos: File[] = [],
  quietErrors?: boolean
): Promise<HandwritingRef> => {
  const background = await resolveBackground(paperPhoto, baseBackground);
  const photoImages = await Promise.all(
    photos.map(async (photo) => ({
      image: await loadPhotoBitmap(photo),
      x: photo.x,
      y: photo.y,
      w: photo.w,
      ar: photo.ar,
    }))
  );
  const layout = resolveLayout(strokes);
  const png = await composePng(
    strokes,
    photoImages,
    layout,
    background.image,
    appendPhotos
  );
  const pngSha256 = await sha256Hex(png);
  const presign = await api.private.post<PresignResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: [
        {
          fileName: 'handwriting.png',
          contentType: 'image/png',
          sizeBytes: png.size,
          targetType: 'HANDWRITING_PNG',
        },
      ],
    },
    quietConfig(quietErrors)
  );
  const pngItem = presign.data.mediaAssetList[0];
  if (!pngItem) throw new Error('손필기 업로드 주소를 받지 못했어요.');
  await putObject(pngItem, png);
  return {
    pngMediaId: pngItem.id,
    strokesMediaId: null,
    strokesDeferred: false,
    strokeCount: 0,
    strokeBytes: 0,
    strokesSha256: null,
    pngSha256,
    schemaVersion: STROKES_SCHEMA_VERSION,
    ...resolveLayout(strokes),
  };
};

/**
 * 획 -> PNG + 획 JSON(gz) 두 객체를 올리고 서버가 요구하는 HandwritingRef 를 만든다.
 * 획 객체만 실패하면 PNG 만 올리고 strokesDeferred 로 표시한다(계약 §0.4).
 * 빈 획이어도 PNG(흰 바탕)는 올린다. 서버가 strokeCount=0 으로 빈 제출을 판정한다.
 */
const uploadHandwritingInner = async ({
  strokes,
  pngOnly = false,
  paperPhoto = null,
  baseBackground = null,
  photos = [],
  appendPhotos = [],
  quietErrors,
}: UploadHandwritingInput & QuietOption): Promise<HandwritingRef> => {
  if (pngOnly)
    return uploadPngOnly(
      strokes,
      paperPhoto,
      baseBackground,
      photos,
      appendPhotos,
      quietErrors
    );
  const background = await resolveBackground(paperPhoto, baseBackground);
  const photoImages = await Promise.all(
    photos.map(async (photo) => ({
      image: await loadPhotoBitmap(photo),
      x: photo.x,
      y: photo.y,
      w: photo.w,
      ar: photo.ar,
    }))
  );
  const layout = resolveLayout(strokes);
  const png = await composePng(
    strokes,
    photoImages,
    layout,
    background.image,
    appendPhotos
  );
  const payload: StrokesPayload = {
    ...buildStrokesPayload(strokes, photos),
    ...(background.dataUrl ? { paperPhoto: background.dataUrl } : {}),
  };
  const strokesBlob = await gzipText(JSON.stringify(payload));
  const [pngSha256, strokesSha256] = await Promise.all([
    sha256Hex(png),
    sha256Hex(strokesBlob),
  ]);

  const presign = await api.private.post<PresignResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: [
        {
          fileName: 'handwriting.png',
          contentType: 'image/png',
          sizeBytes: png.size,
          targetType: 'HANDWRITING_PNG',
        },
        {
          fileName: 'handwriting-strokes.json.gz',
          contentType: 'application/gzip',
          sizeBytes: strokesBlob.size,
          targetType: 'HANDWRITING_STROKES',
        },
      ],
    },
    quietConfig(quietErrors)
  );
  const [pngItem, strokesItem] = presign.data.mediaAssetList;
  if (!pngItem || !strokesItem) {
    throw new Error('손필기 업로드 주소를 받지 못했어요.');
  }

  // PNG 와 획 파일은 서로 기다릴 이유가 없어 함께 올린다. 획만 실패하면 PNG 만 남기고 strokesDeferred 로 표시한다.
  let strokesUploaded = true;
  await Promise.all([
    putObject(pngItem, png),
    putObject(strokesItem, strokesBlob).catch(() => {
      strokesUploaded = false;
    }),
  ]);

  return {
    pngMediaId: pngItem.id,
    strokesMediaId: strokesUploaded ? strokesItem.id : null,
    strokesDeferred: !strokesUploaded,
    strokeCount: strokes.length,
    strokeBytes: strokesBlob.size,
    strokesSha256: strokesUploaded ? strokesSha256 : null,
    pngSha256,
    schemaVersion: payload.schemaVersion,
    layoutWidth: payload.layoutWidth,
    layoutHeight: payload.layoutHeight,
  };
};

export type AttachedStrokes = {
  strokesMediaId: number;
  strokeCount: number;
  strokeBytes: number;
  strokesSha256: string;
};

/** 획 객체(gz) 하나만 올린다. 먼저 실패한 업로드를 다시 시도할 때 쓴다. */
const uploadStrokesObject = async (
  strokes: Stroke[],
  photos: PhotoObject[] = []
): Promise<AttachedStrokes> => {
  const strokesBlob = await gzipText(
    JSON.stringify(buildStrokesPayload(strokes, photos))
  );
  const strokesSha256 = await sha256Hex(strokesBlob);
  const presign = await api.private.post<PresignResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: [
        {
          fileName: 'handwriting-strokes.json.gz',
          contentType: 'application/gzip',
          sizeBytes: strokesBlob.size,
          targetType: 'HANDWRITING_STROKES',
        },
      ],
    }
  );
  const item = presign.data.mediaAssetList[0];
  if (!item) throw new Error('손필기 업로드 주소를 받지 못했어요.');
  await putObject(item, strokesBlob);
  return {
    strokesMediaId: item.id,
    strokeCount: strokes.length,
    strokeBytes: strokesBlob.size,
    strokesSha256,
  };
};

/** POST /api/student/handwriting/{assetId}/strokes. PNG 만 저장된 쪽에 획을 붙인다. */
const attachStrokes = async (assetId: number, attached: AttachedStrokes) => {
  const response = (await api.private.post(
    `/student/handwriting/${assetId}/strokes`,
    attached
  )) as { data?: { strokesPending?: boolean } };
  return { strokesPending: response?.data?.strokesPending === true };
};

/** 받아 온 획 객체(gz)를 풀어 Stroke[] 로. 판 이어 쓰기에 쓴다. */
const fetchStrokesPayload = async (
  strokesUrl: string
): Promise<{
  strokes: Stroke[];
  paperPhoto: string | null;
  photos: NonNullable<StrokesPayload['photos']>;
}> => {
  const response = await fetch(strokesUrl);
  if (!response.ok || !response.body) {
    throw new Error('예전 획을 불러오지 못했어요.');
  }
  const text = await new Response(
    response.body.pipeThrough(new DecompressionStream('gzip'))
  ).text();
  const parsed = JSON.parse(text) as Partial<StrokesPayload>;
  return {
    strokes: normalizeStrokes(parsed.strokes, {
      layoutWidth: parsed.layoutWidth,
      layoutHeight: parsed.layoutHeight,
    }),
    paperPhoto:
      typeof parsed.paperPhoto === 'string' ? parsed.paperPhoto : null,
    photos: Array.isArray(parsed.photos)
      ? parsed.photos.filter(
          (photo) =>
            photo &&
            typeof photo.mediaId === 'string' &&
            [photo.x, photo.y, photo.w, photo.ar].every(Number.isFinite)
        )
      : [],
  };
};

const fetchStrokes = async (strokesUrl: string): Promise<Stroke[]> =>
  (await fetchStrokesPayload(strokesUrl)).strokes;

/** 문제 가져오기(사진) 업로드. targetType=WRONG_ANSWER_IMPORT (§0.4 새 targetType). */
const uploadImportPhoto = async (
  file: File
): Promise<{ mediaAssetId: number; sha256: string }> => {
  const presign = await api.private.post<PresignResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: [
        {
          fileName: file.name,
          contentType: file.type || 'image/jpeg',
          sizeBytes: file.size,
          targetType: 'WRONG_ANSWER_IMPORT',
        },
      ],
    }
  );
  const item = presign.data.mediaAssetList[0];
  if (!item) {
    throw new Error('사진 업로드 주소를 받지 못했어요.');
  }
  await putObject(item, file);
  return { mediaAssetId: item.id, sha256: await sha256Hex(file) };
};

/** POST /api/student/consents (백엔드 4차). 같은 상태를 다시 보내도 안전하다. */
const grantConsent = async (
  consentType: string,
  { quietErrors }: QuietOption = {}
) => {
  await api.private.post(
    '/student/consents',
    { consentType, granted: true },
    quietConfig(quietErrors)
  );
};

/** GET /api/student/consents/{type}. 동의한 적이 없으면 granted=false. */
const getConsent = async (
  consentType: string,
  { quietErrors }: QuietOption = {}
): Promise<{ granted: boolean }> => {
  const response = (await api.private.get(
    `/student/consents/${consentType}`,
    quietConfig(quietErrors)
  )) as {
    data?: { granted?: boolean; version?: string; currentVersion?: string };
  };
  const data = response?.data;
  // 동의한 문구 버전이 지금 받는 버전과 다르면 동의하지 않은 것으로 본다(교차 리뷰 P1-3).
  // 서버가 버전을 안 주는 옛 응답이면 granted 만 본다.
  const versionMatches =
    !data?.currentVersion || data.version === data.currentVersion;
  return { granted: data?.granted === true && versionMatches };
};

/** 올리기 전체 상한(그림 만들기·해시·주소 받기·올리기). 넘으면 실패로 알려 제출 화면이 끝없이 돌지 않게 한다. */
const uploadHandwriting = (
  input: UploadHandwritingInput,
  options: QuietOption = {}
): Promise<HandwritingRef> =>
  withTimeout(
    uploadHandwritingInner({ ...input, ...options }),
    60_000,
    '손글씨를 올리는 데 너무 오래 걸려요. 다시 눌러 주세요.'
  );

export const handwritingRepository = {
  getConsent,
  grantConsent,
  uploadHandwriting,
  uploadStrokesObject,
  attachStrokes,
  fetchStrokes,
  fetchStrokesPayload,
  photoToDataUrl,
  uploadImportPhoto,
};
