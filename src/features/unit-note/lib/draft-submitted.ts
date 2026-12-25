/**
 * 서버에 낸 시각. 못 읽은 초안 칸은 지우기가 거절되어 옛 초안이 남을 수 있어, 낸 것보다 오래된 초안은 되살리지 않는다.
 * 초안(IndexedDB)과 따로 localStorage 에 둔다.
 */
const keyOf = (draftKey: string) => `draft-submitted:${draftKey}`;

export const markDraftSubmitted = (draftKey: string) => {
  try {
    window.localStorage.setItem(keyOf(draftKey), String(Date.now()));
  } catch {
    // 저장이 막힌 기기에서는 표시 없이 간다.
  }
};

export const isSubmittedDraft = (draftKey: string, savedAt?: number) => {
  try {
    const at = Number(window.localStorage.getItem(keyOf(draftKey)) ?? 0);
    return at > 0 && (savedAt ?? 0) <= at;
  } catch {
    return false;
  }
};
