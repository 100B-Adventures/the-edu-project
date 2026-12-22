import React from 'react';

import { cn } from '@/shared/lib';

type SplitRatio =
  | 'v22'
  | 'agenda'
  | 'legacy'
  | 'aside-340'
  | 'aside-360'
  | 'best-360'
  | 'declare'
  | 'rail-200';

type SplitLayoutProps = React.ComponentPropsWithRef<'div'> & {
  ratio?: SplitRatio;
};

const RATIO_CLASS: Record<SplitRatio, string> = {
  v22: 'lg:grid-split-v22',
  agenda: 'lg:grid-split-agenda',
  legacy: 'lg:grid-split-legacy',
  'aside-340': 'shell:grid-split-aside-340 shell:gap-x-odok-split-gap',
  'aside-360': 'shell:grid-split-aside-360 shell:gap-x-odok-split-gap-path',
  /** 후보 격자 + 오른쪽 미리보기(t.tbest). 칸 폭은 aside-360 과 같고 간격만 24. 시안 .w-m .bst 는 한 칸이라 두 칸은 desktop(1200) 부터. */
  'best-360': 'desktop:grid-split-aside-360 desktop:gap-x-odok-split-gap',
  declare: 'shell:grid-split-declare shell:gap-x-odok-split-gap-declare',
  'rail-200': 'shell:grid-split-rail-200 shell:gap-x-odok-split-gap-rail',
};

const SplitLayoutRoot = ({
  ratio = 'v22',
  className,
  ...props
}: SplitLayoutProps) => (
  <div
    className={cn(
      'gap-block-gap grid min-w-0 grid-cols-1 items-start',
      RATIO_CLASS[ratio],
      className
    )}
    {...props}
  />
);

const SplitLayoutPane = ({
  className,
  ...props
}: React.ComponentPropsWithRef<'section'>) => (
  <section
    className={cn('min-w-0', className)}
    {...props}
  />
);

export const SplitLayout = Object.assign(SplitLayoutRoot, {
  Pane: SplitLayoutPane,
});
export type { SplitRatio };
