import { useSyncExternalStore } from 'react';

const subscribeNothing = () => () => {};

/**
 * 서버와 하이드레이션 첫 렌더에서는 false, 그 뒤와 클라이언트 전환에서는 true.
 * 서버 HTML 은 조회 캐시가 빈 채로 그려진다. 하이드레이션 도중 다른 컴포넌트가 먼저 조회를 받아 캐시가 차면
 * 캐시를 첫 렌더에 그대로 읽는 컴포넌트가 서버와 다른 글자를 그려 React #418 이 난다. 그런 자리는 이 값이
 * true 가 된 뒤에 캐시 값을 쓴다.
 */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  );
