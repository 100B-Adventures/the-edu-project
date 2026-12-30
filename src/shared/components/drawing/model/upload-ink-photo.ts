import { api } from '@/shared/api';
import type { PresignBatchResponse } from '@/shared/components/editor';
import { timeoutSignal, withTimeout } from '@/shared/lib/with-timeout';

/** 줄이기: 긴 변 1600px 이하 · JPEG 0.82, 1.5MB 를 넘으면 0.7 로 한 번 더, 그래도 3MB 를 넘으면 실패(FDD §5.2). */
const MAX_EDGE = 1600;
const QUALITY = 0.82;
const QUALITY_RETRY = 0.7;
const SOFT_LIMIT_BYTES = 1.5 * 1024 * 1024;
export const NOTE_PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const PUT_TIMEOUT_MS = 15_000;
const PRESIGN_TIMEOUT_MS = 20_000;

export type PhotoUploadErrorCode = 'format' | 'size' | 'network';

/** 사진을 올리지 못했다(E-NWR-2). 종류는 문구를 고르는 데 쓴다. */
export class PhotoUploadError extends Error {
  readonly code: PhotoUploadErrorCode;
  constructor(code: PhotoUploadErrorCode) {
    super(
      code === 'format'
        ? '이 사진 형식은 붙일 수 없어요. 사진(JPG·PNG)으로 다시 골라 주세요.'
        : code === 'size'
          ? '사진이 너무 커요. 다른 사진으로 골라 주세요.'
          : '사진을 올리지 못했어요.'
    );
    this.name = 'PhotoUploadError';
    this.code = code;
  }
}

export type UploadedInkPhoto = {
  mediaId: string;
  /** 줄인 사진의 세로/가로 비율(h/w). 올릴 때 한 번 읽어 고정한다. */
  ar: number;
  /** 줄인 사진의 가로 픽셀(원본보다 키워 붙이지 않는 기준). */
  naturalWidth: number;
  bytes: number;
  /** 화면에 바로 보이는 로컬 주소(objectURL). 올린 직후 서버 주소를 기다리지 않는다. */
  src: string;
  blob: Blob;
};

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) =>
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality)
  );

/** 올리기 전에 줄인다. 투명 PNG 는 흰 바탕 JPEG 로 줄인다. gif 등은 거절한다. */
export const shrinkInkPhoto = async (
  file: Blob,
  maxEdge: number = MAX_EDGE
): Promise<{ blob: Blob; width: number; height: number }> => {
  if (file.type && !/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type))
    throw new PhotoUploadError('format');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoUploadError('format');
  }
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PhotoUploadError('format');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  let blob = await toJpeg(canvas, QUALITY);
  if (blob && blob.size > SOFT_LIMIT_BYTES)
    blob = await toJpeg(canvas, QUALITY_RETRY);
  if (!blob) throw new PhotoUploadError('format');
  if (blob.size > NOTE_PHOTO_MAX_BYTES) throw new PhotoUploadError('size');
  return { blob, width, height };
};

/**
 * 사진 한 장 올리기(AC-85h, FDD §8.1): 줄이기 → presign-batch(NOTE_PHOTO) → PUT. 올리고 나서야 종이에 개체가 생긴다.
 * 실패하면 PhotoUploadError 로 던진다(부른 쪽이 장수를 그대로 두고 "다시 시도"를 보인다).
 */
export const uploadInkPhoto = async (
  file: Blob,
  targetType: 'NOTE_PHOTO' | 'SOLUTION_NOTE_PAPER' = 'NOTE_PHOTO'
): Promise<UploadedInkPhoto> => {
  const { blob, width, height } = await shrinkInkPhoto(file);
  try {
    const presign = await withTimeout(
      api.private.post<PresignBatchResponse>(
        '/common/media/presign-batch',
        {
          mediaAssetList: [
            {
              fileName: 'note-photo.jpg',
              contentType: 'image/jpeg',
              sizeBytes: blob.size,
              targetType,
            },
          ],
        },
        { ownNotice: true }
      ),
      PRESIGN_TIMEOUT_MS,
      'presign timeout'
    );
    const asset = presign.data.mediaAssetList[0];
    if (!asset) throw new PhotoUploadError('network');
    const response = await fetch(asset.uploadUrl, {
      method: 'PUT',
      headers: asset.headers,
      body: blob,
      signal: timeoutSignal(PUT_TIMEOUT_MS),
    });
    if (!response.ok) throw new PhotoUploadError('network');
    return {
      mediaId: asset.mediaId,
      ar: height / width,
      naturalWidth: width,
      bytes: blob.size,
      src: URL.createObjectURL(blob),
      blob,
    };
  } catch (error) {
    throw error instanceof PhotoUploadError
      ? error
      : new PhotoUploadError('network');
  }
};
