import { handwritingRepository } from '@/entities/handwriting';

/** 기기 초안(IndexedDB)에 글자로 넣을 종이 사진. data URL 로 담는다. */
export type DraftPhoto = { name: string; type: string; dataUrl: string };

export const fileToDraftPhoto = (file: File): Promise<DraftPhoto> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        name: file.name,
        type: file.type,
        dataUrl: String(reader.result),
      });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export const draftPhotoToFile = async (photo: DraftPhoto): Promise<File> => {
  const blob = await (await fetch(photo.dataUrl)).blob();
  return new File([blob], photo.name, { type: photo.type });
};

/** 종이 사진을 줄이지 못해 판에 실을 수 없다. 저장을 막고 이 글을 보인다(원본을 상한 없이 담지 않는다). */
export const PHOTO_SHRINK_FAILED_MESSAGE =
  '사진을 줄이지 못해 저장할 수 없어요. 다른 사진으로 바꿔 주세요.';
export class PhotoShrinkError extends Error {
  constructor() {
    super(PHOTO_SHRINK_FAILED_MESSAGE);
    this.name = 'PhotoShrinkError';
  }
}

/**
 * 서버에 저장하는 필기 JSON(`paperPhoto`)에 넣을 종이 사진. 새로 고침 뒤에도 이 사진을 되살려 다음 저장에 다시 깔 수 있게 한다.
 * 긴 변 1200px · JPEG 0.7 로 줄여 판마다 따라붙는 크기를 제한한다. 줄이지 못하면 원본을 담지 않고 PhotoShrinkError 로 저장을 막는다.
 */
export const photoToStoredBackground = async (file: File): Promise<string> => {
  const shrunk = await handwritingRepository.photoToDataUrl(file, 1200, 0.7);
  if (!shrunk) throw new PhotoShrinkError();
  return shrunk;
};

/** 저장된 필기 JSON 의 사진 참조를 다시 파일로 만든다. */
export const storedBackgroundToFile = (dataUrl: string): Promise<File> =>
  draftPhotoToFile({ name: 'paper.jpg', type: 'image/jpeg', dataUrl });
