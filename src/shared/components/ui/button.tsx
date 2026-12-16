import React from 'react';

import { cn } from '@/shared/lib';
import { VariantProps, cva } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';

export type ButtonProps = React.ComponentPropsWithRef<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    isLoading?: boolean;
    loadingText?: React.ReactNode;
  };

const buttonVariants = cva(
  cn(
    'focus-ring inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-button border font-label-heading transition-[color,background-color,border-color,opacity,transform,box-shadow] duration-100',
    'disabled:border-line-line2 disabled:bg-background-inactive disabled:text-text-inactive disabled:pointer-events-none',
    'active:translate-y-px active:opacity-90'
  ),
  {
    variants: {
      variant: {
        primary: cn(
          'border-orange-10 bg-orange-9 text-white',
          'hover:bg-orange-10 active:bg-orange-11'
        ),
        secondary: cn(
          'border-orange-9 bg-white text-orange-9',
          'hover:bg-orange-1 active:bg-orange-2'
        ),
        outlined: cn(
          'border-line-line2 bg-white text-text-main',
          'hover:bg-gray-1 active:bg-gray-2'
        ),
        ghost:
          'border-transparent bg-transparent text-text-main hover:bg-gray-1 active:bg-gray-2',
        danger:
          'border-system-warning bg-system-warning text-white hover:opacity-90 active:opacity-80',
        unstyled: '',
      },
      size: {
        large:
          'h-control-xl px-button-wide-x font-headline2-heading disabled:font-headline2-normal',
        medium:
          'h-control-md px-button-default-x font-body2-heading disabled:font-body2-normal',
        small: cn(
          'h-control-visual-sm rounded-control-compact px-button-compact-x font-label-heading disabled:font-label-normal',
          // 보이는 높이는 36px, 가상 요소가 위아래 4px씩 넓혀 누름 영역 44px를 보장한다.
          "relative after:absolute after:inset-x-0 after:-inset-y-control-hit after:content-['']"
        ),
        xsmall:
          'h-control-xs px-button-compact-x font-body2-heading disabled:font-body2-normal',
        cta: 'min-h-control-lg px-button-default-x font-label-heading shadow-cta active:shadow-none',
        compact: 'min-h-control-sm px-button-compact-x font-caption-heading',
        chip: cn(
          'h-chip-visible relative rounded-pill px-button-chip-x font-caption-heading',
          // 보이는 높이는 30px, 누름 영역은 위아래 7px 씩 넓혀 44px(수치표 C-13)
          "after:absolute after:inset-x-0 after:-inset-y-chip-hit after:content-['']"
        ),
        icon: 'size-touch-min p-0',
        none: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'medium',
    },
  }
);

export const Button = ({
  className,
  variant,
  size,
  children,
  asChild = false,
  isLoading = false,
  loadingText,
  disabled,
  ...props
}: ButtonProps) => {
  const Component = asChild ? Slot.Root : 'button';
  const isUnstyled = variant === 'unstyled';
  const isCompactVisual = !isUnstyled && size === 'small';

  return (
    <Component
      type={asChild ? undefined : 'button'}
      className={cn(
        isUnstyled
          ? 'focus-ring disabled:pointer-events-none'
          : buttonVariants({ variant, size }),
        className
      )}
      aria-busy={isLoading || undefined}
      aria-disabled={isLoading || disabled || undefined}
      data-visual-control={isCompactVisual ? 'compact' : undefined}
      disabled={asChild ? undefined : isLoading || disabled}
      {...props}
    >
      {asChild ? (
        children
      ) : isLoading ? (
        <>
          <LoaderCircle
            aria-hidden="true"
            className="mr-inline-gap size-4 animate-spin"
          />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </Component>
  );
};
