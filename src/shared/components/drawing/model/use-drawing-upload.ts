import { api } from '@/shared/api';
import type { PresignBatchResponse } from '@/shared/components/editor';
import { perfMark } from '@/shared/lib/perf-mark';
import { timeoutSignal, withTimeout } from '@/shared/lib/with-timeout';
import { useMutation } from '@tanstack/react-query';

import { loadPhotoBitmap } from '../lib/load-photo-image';
import type { PhotoObject, Stroke } from '../types';
import { exportInkToBlob, exportStrokesToBlob } from '../utils/export-image';

/* ─────────────────────────────────────────────────────
 * useDrawingUpload — 드로잉 스냅샷 업로드
 *  획(Stroke[]) → PNG Blob → presign-batch → S3 PUT → media_asset 식별자 반환.
 *  풀이공유(solutionType=DRAWING)의 drawingImageMediaId 확보에 사용한다.
 *  presign 흐름은 editor의 useFileUpload와 동일(공통 미디어 파이프라인).
 * ────────────────────────────────────────────────────*/

/** 그림 만들기·업로드 주소·올리기 전체 상한. 넘으면 실패로 알리고 쓴 필기는 그대로 두어 다시 누르게 한다. */
const UPLOAD_TIMEOUT_MS = 60_000;
const PUT_TIMEOUT_MS = 45_000;
const FILE_NAME = 'solution-drawing.png';
const CONTENT_TYPE = 'image/png';

type DrawingUploadResult = {
  mediaId: string;
  mediaAssetId: number;
};

type DrawingTargetType =
  | 'PENDING_ATTACHMENT'
  | 'CHALLENGE_REVIEW_DRAWING'
  | 'UNIT_NOTE_PAGE';

/**
 * 획만 주거나, 종이 사진을 바탕으로 같이 준다(사진만 있어도 올릴 수 있다).
 * photos 가 있으면 종이 위 사진 개체로 합성한다(paper = 종이 크기 px, urls = mediaId → 보이는 주소).
 */
type DrawingInput =
  | Stroke[]
  | {
      strokes: Stroke[];
      paperPhoto?: File | null;
      photos?: PhotoObject[];
      paper?: { w: number; h: number };
      urls?: Record<string, string>;
      /** true 면 획·사진이 없어도 흰 종이 한 장으로 올린다(쪽 추가). paper 가 있어야 한다. */
      blank?: boolean;
    };

const uploadDrawing = async (
  input: DrawingInput,
  targetType: DrawingTargetType,
  ownNotice: boolean
): Promise<DrawingUploadResult> => {
  const strokes = Array.isArray(input) ? input : input.strokes;
  const paperPhoto = Array.isArray(input) ? null : (input.paperPhoto ?? null);
  const photos = Array.isArray(input) ? [] : (input.photos ?? []);
  const blank = !Array.isArray(input) && Boolean(input.blank);
  if (!blank && strokes.length === 0 && !paperPhoto && photos.length === 0) {
    throw new Error('드로잉이 비어 있습니다.');
  }

  const paper = !Array.isArray(input) ? input.paper : undefined;
  const urls = !Array.isArray(input) ? input.urls : undefined;
  const blob =
    blank && paper && strokes.length === 0 && photos.length === 0
      ? await exportStrokesToBlob([], {
          width: paper.w,
          height: paper.h,
          scale: 1,
        })
      : photos.length > 0 && paper
        ? await exportInkToBlob(
            strokes,
            await Promise.all(
              photos.map(async (photo) => ({
                image: await loadPhotoBitmap(
                  photo,
                  photo.mediaId ? urls?.[photo.mediaId] : undefined
                ),
                x: photo.x,
                y: photo.y,
                w: photo.w,
                ar: photo.ar,
              }))
            ),
            paper
          )
        : await exportStrokesToBlob(
            strokes,
            paperPhoto
              ? { backgroundImage: await createImageBitmap(paperPhoto) }
              : {}
          );
  perfMark('note-save', 'export-done');

  const presignData = await api.private.post<PresignBatchResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: [
        {
          fileName: FILE_NAME,
          contentType: CONTENT_TYPE,
          sizeBytes: blob.size,
          targetType,
        },
      ],
    },
    { ownNotice }
  );

  perfMark('note-save', 'presign-done');
  const mediaAsset = presignData.data.mediaAssetList[0];
  if (!mediaAsset) {
    throw new Error('드로잉 업로드 정보를 가져오지 못했습니다.');
  }

  const uploadResponse = await fetch(mediaAsset.uploadUrl, {
    method: 'PUT',
    headers: mediaAsset.headers,
    body: blob,
    signal: timeoutSignal(PUT_TIMEOUT_MS),
  });

  if (!uploadResponse.ok) {
    throw new Error('드로잉 업로드에 실패했습니다.');
  }

  perfMark('note-save', 'upload-done');
  return { mediaId: mediaAsset.mediaId, mediaAssetId: mediaAsset.id };
};

export const useDrawingUpload = (
  targetType: DrawingTargetType = 'PENDING_ATTACHMENT',
  { ownNotice = false }: { ownNotice?: boolean } = {}
) => {
  const mutation = useMutation({
    mutationFn: (input: DrawingInput) =>
      withTimeout(
        uploadDrawing(input, targetType, ownNotice),
        UPLOAD_TIMEOUT_MS,
        '그림을 올리는 데 너무 오래 걸려요. 쓴 필기는 그대로예요. 다시 눌러 주세요.'
      ),
  });

  return {
    uploadDrawingAsync: mutation.mutateAsync,
    isUploading: mutation.isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
};
