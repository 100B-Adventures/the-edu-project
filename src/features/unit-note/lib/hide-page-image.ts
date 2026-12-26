/**
 * 쪽 그림을 감추고 획을 그리는가. 직접 쓴 쪽은 획·사진이 있을 때, 올린 사진 쪽은 옛 저장이 그림을 필기 PNG 로 바꿨고
 * 그 필기를 읽었을 때다(필기 PNG 에는 올린 원본이 없어 감춰도 잃는 것이 없다). 학생 화면과 선생님 화면이 같이 쓴다.
 */
export const hidesPageImage = ({
  source,
  imageReplaced,
  saved,
  drawn,
}: {
  source: string | undefined;
  imageReplaced: boolean | undefined;
  /** 저장한 필기를 읽었다. */
  saved: boolean;
  /** 그릴 획이나 사진이 있다. */
  drawn: boolean;
}) => (source === 'PEN' ? drawn : Boolean(imageReplaced) && saved);
