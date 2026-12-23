/**
 * 레벨 테스트 실전편 사진 단계 이어받기(M98). 자기선언 쓰기로 갔다가 돌아와도 사진 단계와 올린 사진이 남는다.
 * 같은 테스트 번호일 때만 쓴다. 탭을 닫으면 사라지는 sessionStorage 에 둔다.
 */
const KEY = 'odok-level-photo-resume';

export type LevelPhotoResume = {
  testId: number;
  mediaId: number;
  name: string;
  preview: string | null;
};

export const saveLevelPhoto = (value: LevelPhotoResume) => {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    try {
      // 미리보기가 커서 못 담으면 미리보기 없이 둔다.
      window.sessionStorage.setItem(
        KEY,
        JSON.stringify({ ...value, preview: null })
      );
    } catch {
      // 저장소를 못 쓰면 이어받기만 건너뛴다.
    }
  }
};

export const readLevelPhoto = (testId: number): LevelPhotoResume | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<LevelPhotoResume>;
    if (
      value.testId !== testId ||
      typeof value.mediaId !== 'number' ||
      typeof value.name !== 'string'
    )
      return null;
    return {
      testId,
      mediaId: value.mediaId,
      name: value.name,
      preview: typeof value.preview === 'string' ? value.preview : null,
    };
  } catch {
    return null;
  }
};

export const clearLevelPhoto = () => {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // 저장소를 못 쓰면 지울 것도 없다.
  }
};
