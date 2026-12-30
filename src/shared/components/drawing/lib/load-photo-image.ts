import type { PhotoObject } from '../types';

/** 사진을 읽지 못해 합성을 못 한다(저장을 막고 알린다). */
export class PhotoLoadError extends Error {
  constructor() {
    super(
      '사진을 불러오지 못해 저장하지 못했어요. 새로 고침한 뒤 다시 저장해 주세요.'
    );
    this.name = 'PhotoLoadError';
  }
}

/**
 * 사진 개체의 그림 바이트를 읽어 합성에 쓸 비트맵으로 만든다. 로컬 objectURL·data URL 은 바로 읽히고,
 * 다시 연 노트의 보이는 주소(NB-23)는 저장소가 CORS 로 읽기를 허락해야 한다(미허락이면 PhotoLoadError).
 */
export const loadPhotoBitmap = async (
  photo: PhotoObject,
  fallbackSrc?: string
): Promise<ImageBitmap> => {
  const src = photo.src ?? fallbackSrc;
  if (!src) throw new PhotoLoadError();
  try {
    // 화면의 <img>(crossorigin 없음)가 먼저 캐시에 둔 응답에는 CORS 머리가 없어 그대로 다시 쓰면 읽기가 막힌다.
    const response = await fetch(
      src,
      /^https?:/i.test(src) ? { cache: 'reload' } : undefined
    );
    if (!response.ok) throw new PhotoLoadError();
    return await createImageBitmap(await response.blob());
  } catch {
    throw new PhotoLoadError();
  }
};
