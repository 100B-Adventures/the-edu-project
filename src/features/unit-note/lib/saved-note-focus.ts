/** 노트를 저장하고 목록으로 돌아올 때, 목록이 그 노트의 과목·단원을 열도록 단원 번호를 한 번만 넘긴다. */
const KEY = 'dedu-saved-note-node';

export const rememberSavedNote = (nodeId: number) => {
  try {
    window.sessionStorage.setItem(KEY, String(nodeId));
  } catch {
    /* 저장소가 막혀 있으면 평소 순서로 연다 */
  }
};

/** 읽으면 지운다. 없거나 숫자가 아니면 null. */
export const takeSavedNote = (): number | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw === null) return null;
    window.sessionStorage.removeItem(KEY);
    const id = Number(raw);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
};
