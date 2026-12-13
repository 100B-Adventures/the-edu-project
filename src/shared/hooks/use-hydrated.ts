import { useSyncExternalStore } from 'react';

const subscribeNothing = () => () => {};

/**
 * 서버와 하이드레이션 첫 렌더에서는 false, 그 뒤와 클라이언트 전환에서는 true.
 * 하이드레이션은 화면 조각별로 시간차를 두고 일어난다. 그 사이 세션 같은 클라이언트 상태가 먼저 차면
 * 늦게 하이드레이션되는 조각의 첫 렌더가 서버 HTML 과 달라져 React #418 이 난다.
 * 서버 HTML 에 영향 주는 클라이언트 상태는 이 값이 true 가 된 뒤에만 읽는다.
 */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  );
