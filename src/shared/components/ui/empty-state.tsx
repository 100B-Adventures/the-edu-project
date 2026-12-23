import React from 'react';

import { cn } from '@/shared/lib';

type EmptyStateProps = React.ComponentPropsWithRef<'section'> & {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  /** 'page' = 화면 하나를 대신하는 안내(시안 _edge.js `.st-box.ed-full`): 가운데 560 폭, 실선 테두리, 큰 제목. */
  variant?: 'inline' | 'page';
};

export const EmptyState = ({
  title,
  description,
  icon,
  action,
  className,
  variant = 'inline',
  ...props
}: EmptyStateProps) => (
  <section
    className={cn(
      'border-line-line1 rounded-card px-empty-pad-x py-empty-pad-y flex min-w-0 flex-col items-center border border-dashed bg-white text-center',
      variant === 'page' &&
        'rounded-odok-done-card shell:px-8 shell:py-10 shell:mt-12 shell:w-[calc(100%-2rem)] mx-auto mt-6 w-full max-w-140 border-solid',
      className
    )}
    {...props}
  >
    {icon && (
      <div
        className={cn(
          'mb-content-gap',
          variant === 'page' ? 'text-gray-9' : 'text-gray-7'
        )}
      >
        {icon}
      </div>
    )}
    {/* text-heading-wrap·text-two-lines 는 cn 밖에 둔다: tailwind-merge 가 글자색으로 오해해 색 클래스를 지운다. */}
    <h3
      className={`${cn(
        'text-text-main',
        variant === 'page' ? 'font-headline1-heading' : 'font-body2-heading'
      )} text-heading-wrap`}
    >
      {title}
    </h3>
    {description && (
      <p
        className={`${cn(
          'text-gray-9 mt-content-gap max-w-full',
          variant === 'page' ? 'font-body2-normal' : 'font-caption-normal'
        )} text-two-lines`}
      >
        {description}
      </p>
    )}
    {action && <div className="mt-card-pad">{action}</div>}
  </section>
);
