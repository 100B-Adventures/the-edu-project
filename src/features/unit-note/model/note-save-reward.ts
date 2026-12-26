/** 저장·제출 응답에 실려 오는 보상(서버 값). 지급 대상이 아니면 응답에 없다. */
export type SaveReward = { exp: number; reason?: string | null };

export const DAILY_CAP_TEXT = '오늘 받을 수 있는 EXP 를 다 받았어요';
export const NOTE_SAVED_TEXT = '개념노트를 저장했어요';

let capNoticeDay = '';

/**
 * FDD NW4: 개념노트 저장 성공 때 보이는 문구(PRD v3.0.5 "받는 것은 EXP 하나").
 * 받은 값이 0 이면 EXP 를 말하지 않는다. 하루 상한 안내는 하루에 한 번만 한다.
 */
export const noteSaveToastText = (
  reward?: SaveReward | null,
  today = new Date().toDateString()
) => {
  if (reward && reward.exp > 0)
    return `+${reward.exp} EXP · ${NOTE_SAVED_TEXT}`;
  if (reward?.reason === 'DAILY_CAP' && capNoticeDay !== today) {
    capNoticeDay = today;
    return DAILY_CAP_TEXT;
  }
  return NOTE_SAVED_TEXT;
};
