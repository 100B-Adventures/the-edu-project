/** 노트 쓰기에서 저장본을 아직 못 읽었을 때 저장·사진·쪽 추가를 막으며 띄우는 안내. */
export const LOAD_FAILED_MESSAGE =
  "쓴 것을 다 불러오지 못했어요. '다시 불러오기'를 누른 뒤에 이어 주세요.";
export const LOADING_MESSAGE =
  '쓴 것을 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요.';
/** 쪽 추가를 막은 까닭. 조회 실패 · 되살리기 실패 · 아직 읽는 중. */
export const addBlockedMessage = (
  loadFailed: boolean,
  restoreFailed: boolean
) => {
  if (loadFailed) return LOAD_FAILED_MESSAGE;
  return restoreFailed
    ? '쓴 것을 다 불러오지 못했어요. 새로고침한 뒤에 쪽을 넣어 주세요.'
    : LOADING_MESSAGE;
};
