'use client';

import React from 'react';

import { cn } from '@/shared/lib';
import { Switch as SwitchPrimitive } from 'radix-ui';

type ToggleProps = React.ComponentProps<typeof SwitchPrimitive.Root> & {
  /** ink = 오독공 마이페이지 알림 카드(시안 `.sw`): 52×30 트랙, 켜지면 검정. */
  look?: 'default' | 'ink';
};

const TRACK = {
  default: cn(
    'size-touch-min before:top-3 before:left-1 before:h-5 before:w-9',
    'data-[state=checked]:before:bg-orange-9',
    'tablet:before:top-2.5 tablet:before:left-0 tablet:before:h-6 tablet:before:w-11'
  ),
  ink: 'h-11 w-13 before:top-1.75 before:left-0 before:h-7.5 before:w-13 data-[state=checked]:before:bg-odok-ink',
};

const THUMB = {
  default: cn(
    'top-3.5 left-1.5 size-4 data-[state=checked]:translate-x-4.5',
    'tablet:top-3 tablet:left-0.5 tablet:size-5 tablet:data-[state=checked]:translate-x-5.5'
  ),
  ink: 'top-2.5 left-0.75 size-6 data-[state=checked]:translate-x-5.5',
};

const Toggle = ({ className, look = 'default', ...props }: ToggleProps) => {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'relative shrink-0 cursor-pointer bg-transparent',
        'before:bg-gray-3 before:absolute before:rounded-full before:transition-colors before:duration-100',
        'disabled:cursor-not-allowed disabled:opacity-50',
        TRACK[look],
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none absolute block rounded-full bg-white shadow-sm transition-transform duration-100',
          THUMB[look]
        )}
      />
    </SwitchPrimitive.Root>
  );
};

export { Toggle };
