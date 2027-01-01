/** 수락 직후 수업 화면에서 한 번만 보이는 연결 안내(유저플로우 A406). 탭 안에서만 남는다. */
const KEY = 'odokgong.just-connected';

type JustConnected = { studyRoomId: number; teacherName: string };

export const rememberJustConnected = (value: JustConnected) => {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // 저장소를 못 쓰면 안내만 빠진다. 연결은 이미 끝났다.
  }
};

/** 이 수업의 안내가 남아 있으면 꺼내고 지운다. */
export const takeJustConnected = (studyRoomId: number): string | null => {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<JustConnected>;
    if (value.studyRoomId !== studyRoomId) return null;
    window.sessionStorage.removeItem(KEY);
    return typeof value.teacherName === 'string' ? value.teacherName : null;
  } catch {
    return null;
  }
};
