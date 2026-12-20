import { uploadInkPhoto } from './upload-ink-photo';

/**
 * 옛 노트의 배경 한 장(legacy 개체, mediaId 없음)을 올려 mediaId 를 받는다(FDD §5.1: 다음 저장 때 v2 로 쓴다).
 * 이미 올린 사진은 그대로 둔다. 실패하면 PhotoUploadError 로 던져 저장을 멈춘다.
 */
export const settleLegacyPhotos = async <
  T extends { mediaId: string | null; src?: string },
>(
  photos: T[],
  targetType: 'NOTE_PHOTO' | 'SOLUTION_NOTE_PAPER' = 'NOTE_PHOTO'
): Promise<T[]> =>
  Promise.all(
    photos.map(async (photo) => {
      if (photo.mediaId || !photo.src) return photo;
      const blob = await (await fetch(photo.src)).blob();
      const uploaded = await uploadInkPhoto(blob, targetType);
      return { ...photo, mediaId: uploaded.mediaId };
    })
  );
