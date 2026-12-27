import { useMemberStore } from '@/store';

/** 저장·제출 응답에 실려 오는 보상(서버 값). 지급 대상이 아니면 응답에 없다. */
export type SaveReward = { exp: number; reason?: string | null };

export const DAILY_CAP_TEXT = '오늘 받을 수 있는 EXP 를 다 받았어요';
export const NOTE_SAVED_TEXT = '개념노트를 저장했어요';

const CAP_NOTICE_KEY = 'odokgong:note-exp-cap-notice-day';
const capNoticeDays = new Map<string, string>();

/** 이 계정에 오늘 상한 안내를 이미 했는가. 안 했으면 했다고 남긴다(새로고침 뒤에도 유지). */
const capNoticed = (today: string) => {
  const key = `${CAP_NOTICE_KEY}:${useMemberStore.getState().member?.id ?? 0}`;
  if (capNoticeDays.get(key) === today) return true;
  capNoticeDays.set(key, today);
  try {
    if (window.localStorage.getItem(key) === today) return true;
    window.localStorage.setItem(key, today);
  } catch {
    // 저장소를 못 쓰면 이 화면이 열려 있는 동안만 기억한다.
  }
  return false;
};

/** 아직 알리지 못한 보상에 새 응답의 보상을 더한다(저장이 중간에 실패해 다시 저장한 경우). */
export const mergeReward = (
  earlier: SaveReward | null | undefined,
  next: SaveReward | null | undefined
): SaveReward | null => {
  if (!earlier || !next) return next ?? earlier ?? null;
  const exp = earlier.exp + next.exp;
  return { exp, reason: exp > 0 ? null : (next.reason ?? earlier.reason) };
};

/**
 * 보상에서 말할 것(PRD v3.0.5 AC-52a·52e): 받은 값이 있으면 "+N EXP",
 * 하루 상한이면 안내를 하루에 한 번, 그 밖에는 말하지 않는다.
 */
export const noteRewardText = (
  reward?: SaveReward | null,
  today = new Date().toDateString()
) => {
  if (reward && reward.exp > 0) return `+${reward.exp} EXP`;
  if (reward?.reason === 'DAILY_CAP' && !capNoticed(today))
    return DAILY_CAP_TEXT;
  return null;
};

/** FDD NW4: 저장 성공 때 보이는 문구. */
export const noteSaveToastText = (
  reward?: SaveReward | null,
  today?: string,
  savedText = NOTE_SAVED_TEXT
) => {
  const text = noteRewardText(reward, today);
  if (!text) return savedText;
  return reward && reward.exp > 0 ? `${text} · ${savedText}` : text;
};
