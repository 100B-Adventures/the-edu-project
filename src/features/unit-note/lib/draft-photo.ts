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
