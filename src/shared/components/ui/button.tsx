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
    'focus-ring inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-button border font-label-heading transition-[color,background-color,border-color,opacity,transform,box-shadow] duration-100',
    // 시안 _shell.css .btn.lock: 바탕 --line(#e7e2db) 글자 --mute(#6b7280), 테두리 없음(바탕과 같게)
    'disabled:border-gray-3 disabled:bg-gray-3 disabled:text-gray-9 disabled:pointer-events-none',
    'active:translate-y-px active:opacity-90'
  ),
  {
    variants: {
      variant: {
        primary: cn(
          'border-odok-cta bg-odok-cta text-white',
          'hover:bg-odok-ink-hover active:bg-odok-ink-press'
        ),
        // 화면에서 꼭 눌러야 할 행동 하나(D-193). 흰 글자 대비 3.2 라 16px 굵은 글자 이상.
        key: cn(
          'border-odok-key bg-odok-key text-base! font-bold text-white',
          'hover:bg-odok-key-hover active:bg-odok-key-press'
        ),
        secondary: cn(
          'border-gray-4 bg-white text-text-main',
          'hover:bg-gray-1 active:bg-gray-2'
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
        small:
          'h-control-sm px-button-compact-x font-body2-heading disabled:font-body2-normal',
        xsmall:
          'h-control-xs px-button-compact-x font-body2-heading disabled:font-body2-normal',
        // 시안 solve.html .bbar .submit: 높이 48(1023 이하)·52, 글자 17·800. 잠겨도 같은 글자다.
        submit: 'h-12 px-6 font-hero-cta shell:h-13',
        cta: 'min-h-control-lg px-button-default-x font-label-heading',
        // 시안 checkout.html .sum .btn: 높이 56 · 글자 17.
        checkout: 'min-h-14 px-button-default-x font-hero-cta',
        // 시안 level.html .ia-go: 56/18px, 1024 이상 64/21px. 잠긴 바탕은 --line 이 아니라 #f1efeb.
        intro: cn(
          'min-h-14 px-button-default-x text-[length:var(--text-odok-go)] font-odok-heavy shell:min-h-control-xl shell:text-[length:var(--text-odok-go-lg)]',
          'disabled:bg-odok-go-lock disabled:border-odok-go-lock'
        ),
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
      disabled={asChild ? undefined : isLoading || disabled}
      {...props}
    >
      {asChild ? (
        children
      ) : isLoading ? (
        <>
          <LoaderCircle
            aria-hidden="true"
            className="size-4 animate-spin"
          />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </Component>
  );
};
