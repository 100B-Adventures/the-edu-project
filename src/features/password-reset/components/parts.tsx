import type { ComponentPropsWithRef, ReactNode } from 'react';

import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib';
import { CircleAlert } from 'lucide-react';

/* 이 화면의 두 단계가 같이 쓰는 조각(시안 find-pw.html 의 .col 머리, .fld, .er, .lk). */

export const Heading = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div>
    <h1
      tabIndex={-1}
      className="font-auth-title text-text-main text-balance outline-none focus-visible:outline-none"
    >
      {title}
    </h1>
    <p className="font-auth-lead text-gray-11 mt-2 text-pretty">{children}</p>
  </div>
);

export const ErrorText = ({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) => (
  <p
    id={id}
    role="alert"
    className={cn(
      'font-field-error text-gray-11 flex items-start gap-1.5 break-keep',
      className
    )}
  >
    <CircleAlert
      aria-hidden
      className="fill-system-warning-text mt-px size-4.5 shrink-0 text-white"
    />
    <span>{children}</span>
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
      {/* 1023 이하에서 이름표는 44px 누름 자리다. 남는 높이만 아래로 겹쳐 칸과의 간격을 시안에 맞춘다. */}
      <label
        htmlFor={id}
        className="font-label-heading text-text-main max-shell:-mb-5.5"
      >
        {label}
      </label>
      {hint && (
        <span
          id={`${id}-hint`}
          className="font-auth-hint text-odok-auth-hint"
        >
          {hint}
        </span>
      )}
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        data-clarity-mask="true"
        className={cn(
          'rounded-card font-auth-input bg-white px-4 placeholder:font-medium',
          'aria-invalid:border-system-warning-text aria-invalid:ring-system-warning-text aria-invalid:ring-1',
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
  'font-auth-link text-gray-11 min-h-touch-min inline-flex items-center underline underline-offset-3 disabled:text-gray-9 disabled:no-underline disabled:tabular-nums';

/** 카카오 안내 줄(.eg-line). 누구에게나 같은 글이다. */
export const NOTE_LINE =
  'bg-gray-2 font-auth-note text-gray-11 rounded-card px-3.5 py-3';
