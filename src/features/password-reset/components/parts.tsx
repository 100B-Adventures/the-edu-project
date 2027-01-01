import type { ComponentPropsWithRef, ReactNode } from 'react';

import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib';

/* 이 화면의 두 단계가 같이 쓰는 조각(시안 find-pw.html 의 .col 머리, .fld, .er, .lk). */

export const Heading = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div>
    <h1 className="font-headline1-heading text-text-main text-balance">
      {title}
    </h1>
    <p className="font-body2-normal text-text-main mt-2 text-pretty">
      {children}
    </p>
  </div>
);

export const ErrorText = ({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) => (
  <p
    id={id}
    role="alert"
    className="font-label-heading text-system-warning"
  >
    {children}
  </p>
);

type FieldProps = ComponentPropsWithRef<'input'> & {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  /** 칸과 오류 글 사이에 놓는 것(다시 받기 단추 줄). */
  children?: ReactNode;
};

export const Field = ({
  id,
  label,
  hint,
  error,
  children,
  className,
  ...props
}: FieldProps) => {
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') ||
    undefined;
  return (
    <div className="grid gap-2">
      <label
        htmlFor={id}
        className="font-label-heading text-text-main"
      >
        {label}
      </label>
      {hint && (
        <span
          id={`${id}-hint`}
          className="font-label-normal text-gray-9"
        >
          {hint}
        </span>
      )}
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'rounded-card font-body2-normal bg-white px-4',
          className
        )}
        {...props}
      />
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
      {children}
    </div>
  );
};

/** 밑줄 글자 단추(.lk). 잠기면 밑줄이 없어진다. */
export const TEXT_BUTTON =
  'font-label-heading text-text-main min-h-touch-min inline-flex items-center underline underline-offset-4 disabled:text-gray-9 disabled:no-underline disabled:tabular-nums';

/** 카카오 안내 줄(.eg-line). 누구에게나 같은 글이다. */
export const NOTE_LINE =
  'bg-gray-2 font-label-heading text-text-main rounded-card px-4 py-3';
