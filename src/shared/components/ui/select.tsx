'use client';

import React from 'react';

import { cn } from '@/shared/lib';
import { createContextFactory } from '@/shared/lib/context';
import { Select as SelectPrimitives } from 'radix-ui';

type SelectChevronDownIconProps = {
  className?: string;
};

export const SelectChevronDownIcon = ({
  className,
}: SelectChevronDownIconProps) => {
  return (
    <ChevronDownIcon
      className={cn(
        'pointer-events-none absolute top-1/2 right-6 size-4 shrink-0 -translate-y-1/2',
        className
      )}
    />
  );
};

type SelectProps = React.ComponentPropsWithRef<typeof SelectPrimitives.Root> & {
  'aria-invalid'?: boolean;
};

const Select = ({
  children,
  'aria-invalid': ariaInvalid = false,
  ...props
}: SelectProps) => {
  return (
    <SelectContext value={{ invalid: !!ariaInvalid }}>
      <SelectPrimitives.Root {...props}>{children}</SelectPrimitives.Root>
    </SelectContext>
  );
};

type SelectTriggerProps = React.ComponentPropsWithRef<
  typeof SelectPrimitives.Trigger
> & {
  placeholder?: string;
  /** 고른 항목 글 대신 보일 글(예: "난이도 중"). 없으면 항목 글을 그대로 보인다. */
  display?: React.ReactNode;
};

const SelectTrigger = ({
  className,

  placeholder,
  display,
  ...props
}: SelectTriggerProps) => {
  const { invalid } = useSelectContext();

  return (
    <SelectPrimitives.Trigger
      className={cn(
        'border-line-line1 h-control-md rounded-input relative flex w-full items-center justify-between border bg-white pr-14 pl-6 text-start outline-hidden',
        'mock-placeholder:text-gray-scale-gray-50',
        '[&>span]:min-w-0',
        'placeholder-text-gray-scale-gray-50',
        'cursor-pointer',
        'mock-[state=open]:[&>svg]:rotate-180',
        'disabled:border-text-inactive disabled:bg-gray-scale-gray-1 disabled:text-text-inactive disabled:pointer-events-none',
        invalid && 'border-system-warning',
        className
      )}
      aria-invalid={invalid}
      {...props}
    >
      <span className="truncate">
        <SelectPrimitives.Value placeholder={placeholder}>
          {display}
        </SelectPrimitives.Value>
      </span>
      <SelectPrimitives.Icon
        className="transition-transform"
        asChild
      >
        <SelectChevronDownIcon />
      </SelectPrimitives.Icon>
    </SelectPrimitives.Trigger>
  );
};

type SelectContentProps = React.ComponentPropsWithRef<
  typeof SelectPrimitives.Content
>;

const SelectContent = ({
  className,
  children,
  position = 'popper',
  ...props
}: SelectContentProps) => {
  return (
    <SelectPrimitives.Portal>
      <SelectPrimitives.Content
        className={cn(
          'border-line-line1 text-main max-w-select-viewport rounded-input relative z-(--z-layer-dialog) overflow-hidden border bg-white',
          'max-h-[var(--radix-select-content-available-height)]',
          position === 'popper' &&
            'w-full min-w-[var(--radix-select-trigger-width)]',
          className
        )}
        position={position}
        alignOffset={0}
        sideOffset={4}
        {...props}
      >
        <SelectPrimitives.Viewport
          className={cn(
            'divide-gray-scale-gray-10 divide-y',
            position === 'popper' && 'h-[var(--radix-select-trigger-height)]'
          )}
        >
          {children}
        </SelectPrimitives.Viewport>
      </SelectPrimitives.Content>
    </SelectPrimitives.Portal>
  );
};

type SelectOptionProps = React.ComponentPropsWithRef<
  typeof SelectPrimitives.Item
> & {
  /** 사람이 지은 이름처럼 길 수 있는 글. 옵션이 글 높이만큼 늘어난다. */
  wrap?: boolean;
};

const SelectOption = ({
  className,
  children,
  wrap = false,
  ...props
}: SelectOptionProps) => {
  return (
    <SelectPrimitives.Item
      className={cn(
        'relative flex w-full cursor-pointer items-center px-6 outline-hidden select-none',
        wrap
          ? 'min-h-control-md py-2 [overflow-wrap:anywhere]'
          : 'h-control-md',
        'focus:bg-gray-scale-gray-1',
        'mock-[state=checked]:text-key-color-primary',
        'mock-disabled:pointer-events-none',
        className
      )}
      {...props}
    >
      <SelectPrimitives.ItemText>{children}</SelectPrimitives.ItemText>
    </SelectPrimitives.Item>
  );
};

Select.Trigger = SelectTrigger;
Select.Content = SelectContent;
Select.Option = SelectOption;

export const PlusIcon = ({ className }: { className?: string }) => {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
    >
      <g clipPath="url(#clip_plus_16)">
        <path
          d="M2.5 7.5L8 7.5L8 13M13.5 7.5L7.99948 7.49948L8 2"
          stroke="currentColor"
        />
      </g>
      <defs>
        <clipPath id="clip_plus_16">
          <rect
            width="16"
            height="16"
            fill="white"
            transform="translate(0 0.5)"
          />
        </clipPath>
      </defs>
    </svg>
  );
};

export const ChevronDownIcon = ({ className }: { className: string }) => {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="17"
      viewBox="0 0 16 17"
      fill="none"
    >
      <g clipPath="url(#clip0_89_1012)">
        <path
          d="M14.772 6.27197L8.27197 12.772L1.77197 6.27197"
          stroke="currentColor"
        />
      </g>
      <defs>
        <clipPath id="clip0_89_1012">
          <rect
            width="16"
            height="16"
            fill="white"
            transform="translate(0 0.5)"
          />
        </clipPath>
      </defs>
    </svg>
  );
};

type SelectContextValue = {
  invalid: boolean;
};

const [SelectContext, useSelectContext] =
  createContextFactory<SelectContextValue>('Select');

export { Select };
