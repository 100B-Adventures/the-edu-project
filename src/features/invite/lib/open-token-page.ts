/**
 * 토큰이 든 초대 주소를 새 문서로 연다. 화면만 바꾸면 토큰 주소 차단(token-url-guard)이
 * 주소가 바뀌는 순간 다시 새 문서로 읽어, 그 사이 시작한 참여 요청 뒤의 이동이 끊긴다.
 */
export const openTokenPage = (path: string) => window.location.replace(path);
