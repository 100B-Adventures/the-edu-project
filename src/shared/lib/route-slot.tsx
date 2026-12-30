import { Fragment, type ReactNode } from 'react';

/**
 * 레이아웃의 children 을 요소(div·main) 바로 아래에 둘 때 감싼다.
 * children 은 서버가 흘려보내는 조각이라 늦게 올 수 있고, 그러면 Next 15.5 에 든 React 가 기다렸다 다시 그릴 때
 * 그 요소를 한 칸 어긋나게 짝지어 #418 이 난다(react#35494). key 있는 Fragment 가 그 기다림을 대신 받는다.
 * 컴포넌트가 아니라 함수인 이유: 서버 레이아웃에서도 Fragment 가 브라우저까지 그대로 가야 한다.
 */
export const routeSlot = (children: ReactNode) => (
  <Fragment key="route-slot">{children}</Fragment>
);
