'use client';

import { type ReactNode, useState } from 'react';

import { Button } from '@/shared/components/ui';
import { cn } from '@/shared/lib';
import { Check } from 'lucide-react';

/** 시안 .sec2: 작은 제목, 큰 제목, 안내 한 줄, 본문 순서. */
export const Section = ({
  kicker,
  title,
  lead,
  children,
}: {
  kicker?: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) => (
  <section className="flex min-w-0 flex-col gap-4">
    <div className="flex flex-col gap-2">
      {kicker && (
        <span className="font-caption-heading text-orange-10">{kicker}</span>
      )}
      <h2 className="font-headline2-heading md:font-headline1-heading text-text-main text-balance">
        {title}
      </h2>
      {lead && (
        <p className="font-label-normal text-text-sub1 leading-relaxed">
          {lead}
        </p>
      )}
    </div>
    {children}
  </section>
);

/** 시안 pickB: 눌러서 고르는 체크 목록과 "n개 골랐어요." 줄. */
export const PickList = ({
  items,
  note,
  testId,
}: {
  items: readonly string[];
  note: string;
  testId: string;
}) => {
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = (index: number) =>
    setPicked((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index]
    );
  return (
    <div
      className="flex flex-col gap-3"
      data-testid={testId}
    >
      <div className="grid gap-2 md:grid-cols-2">
        {items.map((text, index) => {
          const on = picked.includes(index);
          return (
            <Button
              key={text}
              variant="unstyled"
              size="none"
              type="button"
              aria-pressed={on}
              onClick={() => toggle(index)}
              className={cn(
                'rounded-row font-body2-heading min-h-touch-min flex items-center gap-3 border px-4 py-2 text-left',
                on
                  ? 'border-key-color-primary bg-orange-1'
                  : 'border-gray-3 bg-white'
              )}
            >
              <span
                className={cn(
                  'rounded-checkbox flex size-6 shrink-0 items-center justify-center border-2 text-white',
                  on
                    ? 'border-key-color-primary bg-key-color-primary'
                    : 'border-gray-5'
                )}
              >
                {on && (
                  <Check
                    size={14}
                    aria-hidden="true"
                  />
                )}
              </span>
              <span>{text}</span>
            </Button>
          );
        })}
      </div>
      <p className="font-caption-normal text-text-sub2">
        <b className="text-text-main">{picked.length}개 골랐어요.</b> {note}
      </p>
    </div>
  );
};
