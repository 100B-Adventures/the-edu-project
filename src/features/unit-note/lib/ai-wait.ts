/**
 * 방금 저장·업로드한 직후엔 서버가 AI 코멘트를 자동 요청하는 중이라 '읽는 중' 으로 보인다(AC-48g).
 * 서버 요청은 저장이 커밋된 뒤 비동기라 잠깐 '아직 안 만듦' 으로 보일 수 있어, 표시 시각을 브라우저에 남겨 90초만 기다린다.
 */
const TTL_MS = 90_000;
const key = (scope: string) => `ai-wait:${scope}`;

export const markAiWait = (scope: string) => {
  try {
    window.sessionStorage.setItem(key(scope), String(Date.now()));
  } catch {
    // 저장소를 못 써도 코멘트 자체엔 영향이 없다(다시 열면 결과가 보인다).
  }
};

export const clearAiWait = (scopes: string[]) => {
  try {
    scopes.forEach((scope) => window.sessionStorage.removeItem(key(scope)));
  } catch {
    // 저장소를 못 쓰면 지울 것도 없다.
  }
};

/** 기다림이 끝날 때까지 남은 ms. 기다리는 중이 아니면 0. */
export const aiWaitLeft = (scopes: string[]): number => {
  try {
    return Math.max(
      0,
      ...scopes.map((scope) => {
        const at = Number(window.sessionStorage.getItem(key(scope)));
        return at > 0 ? at + TTL_MS - Date.now() : 0;
      })
    );
  } catch {
    return 0;
  }
};

export const isAiWaiting = (scopes: string[]): boolean =>
  aiWaitLeft(scopes) > 0;
