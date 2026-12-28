import type { HTMLAttributes, ReactNode } from 'react';

import { routeSlot } from '@/shared/lib/route-slot';

export type ShellFrameProps = {
  rootProps: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown>;
  bodyProps: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, unknown>;
  /** 본문 앞의 틀 조각(사이드바·위 막대). */
  before?: ReactNode;
  /** 본문 뒤의 틀 조각(아래 탭). */
  after?: ReactNode;
};

/**
 * 틀이 바뀌어도 본문이 다시 마운트되지 않는 뼈대. 로그인 확인이 끝나면 틀이 바뀌는데,
 * 본문의 자리(바깥 div → 둘째 칸 div)가 그대로라 쓰던 글·필기가 남는다.
 * 틀이 없는 경우도 이 뼈대를 쓰고 `contents` 로 배치에서 빠진다.
 */
export const ShellFrame = ({
  rootProps,
  bodyProps,
  before,
  after,
  children,
}: ShellFrameProps & { children: ReactNode }) => (
  <div {...rootProps}>
    {before}
    <div {...bodyProps}>{routeSlot(children)}</div>
    {after}
  </div>
);
