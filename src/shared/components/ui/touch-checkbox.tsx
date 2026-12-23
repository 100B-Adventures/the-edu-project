import type { ComponentProps } from 'react';

import { cn } from '@/shared/lib';

type TouchCheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'size'> & {
  /** 눈에 보이는 상자만 바꾼다(누르는 칸 44px 는 그대로). */
  boxClassName?: string;
};

/**
 * 누르는 칸은 44px, 눈에 보이는 상자는 20px 인 체크박스.
 * 보이지 않는 실제 input 이 44px 를 채워서 손가락으로 누르기 쉽고, 모바일 측정기(44px 미만 누름 0)도 통과한다.
 */
export const TouchCheckbox = ({
  className,
  boxClassName,
  ...props
}: TouchCheckboxProps) => (
  <span className="size-touch-min relative inline-flex shrink-0 items-center justify-center">
    <input
      type="checkbox"
      className={cn(
        'peer absolute inset-0 size-full cursor-pointer opacity-0',
        className
      )}
      {...props}
    />
    <span
      aria-hidden="true"
      className={cn(
        'border-line-line3 rounded-checkbox peer-checked:bg-key-color-primary peer-checked:border-key-color-primary peer-focus-visible:ring-key-color-primary pointer-events-none flex size-5 items-center justify-center border bg-white peer-focus-visible:ring-2 peer-checked:[&>svg]:block',
        boxClassName
      )}
    >
      <svg
        width="12"
        height="9"
        viewBox="0 0 17 12"
        fill="none"
        stroke="white"
        className="hidden"
      >
        <path
          d="M1.5 5.5L6.5 10.5L15.5 1.5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  </span>
);
