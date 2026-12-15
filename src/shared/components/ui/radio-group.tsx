'use client';

import React, { useId } from 'react';

import { cn } from '@/shared/lib';
import { createContextFactory } from '@/shared/lib/context';
import { Label, RadioGroup as RadioGroupPrimitives } from 'radix-ui';

type RadioGroupProps = RadioGroupPrimitives.RadioGroupProps;

const RadioGroup = ({
  className,
  children,
  ['aria-invalid']: ariaInvalid,
  ...props
}: RadioGroupProps) => {
  return (
    <RadioGroupContext value={{ ariaInvalid }}>
      <RadioGroupPrimitives.Root
        className={cn('flex flex-col items-center gap-3', className)}
        {...props}
      >
        {children}
      </RadioGroupPrimitives.Root>
    </RadioGroupContext>
  );
};

type RadioGroupItemProps = React.ComponentPropsWithRef<
  typeof RadioGroupPrimitives.Item
> & {
  /**
   * dot = 동그라미 + 점(기본). pill = 알약 버튼(시안 3.1.9 t-requests `.yn button`): 글자가 곧 선택지이고,
   * 고른 것은 먹색 바탕·흰 글자. 방향키·Tab·aria-checked 는 같은 부품(Radix)이 맡는다.
   */
  variant?: 'dot' | 'pill';
};

const RadioGroupItem = ({
  className,
  variant = 'dot',
  children,
  ...props
}: RadioGroupItemProps) => {
  const id = useId();
  const { ariaInvalid } = useRadioGroupContext();

  if (variant === 'pill') {
    return (
      <RadioGroupPrimitives.Item
        id={id}
        className={cn(
          'rounded-card font-body2-heading focus-ring min-h-choice-pill-h! border-precision px-choice-pill-x inline-flex cursor-pointer items-center justify-center transition-colors',
          'border-gray-3 text-text-main hover:bg-gray-1 font-odok-heavy! bg-white tracking-normal!',
          'data-[state=checked]:border-gray-12 data-[state=checked]:bg-gray-12 data-[state=checked]:hover:bg-gray-12 data-[state=checked]:text-white',
          'disabled:cursor-not-allowed',
          ariaInvalid && 'border-system-warning',
          className
        )}
        {...props}
      >
        {children}
      </RadioGroupPrimitives.Item>
    );
  }

  return (
    <RadioGroupPrimitives.Item
      id={id}
      className={cn(
        'border-line-line3 rounded-pill flex size-6 cursor-pointer items-center justify-center border',
        'disabled:border-line-line2',
        ariaInvalid && '',

        className
      )}
      {...props}
    >
      <RadioGroupPrimitives.Indicator
        className={cn(
          'bg-orange-7 rounded-pill size-3',
          'mock-disabled:bg-gray-scale-gray-20'
        )}
      />
    </RadioGroupPrimitives.Item>
  );
};

const RadioGroupLabel = ({
  className,
  children,
  ...props
}: React.ComponentPropsWithRef<'label'>) => {
  return (
    <Label.Root
      className={cn('', className)}
      {...props}
    >
      {children}
    </Label.Root>
  );
};

type RadioGroupOptionProps = RadioGroupItemProps;

const RadioGroupOption = ({
  className,
  children,
  ...props
}: RadioGroupOptionProps) => {
  const id = useId();

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <RadioGroupItem
        id={id}
        {...props}
      />
      <RadioGroupLabel htmlFor={id}>{children}</RadioGroupLabel>
    </div>
  );
};

RadioGroup.Item = RadioGroupItem;
RadioGroup.Option = RadioGroupOption;

type RadioGroupContextValue = {
  ariaInvalid?: boolean | 'true' | 'false' | 'grammar' | 'spelling' | undefined;
};

const [RadioGroupContext, useRadioGroupContext] =
  createContextFactory<RadioGroupContextValue>('RadioGroup');

export { RadioGroup };
