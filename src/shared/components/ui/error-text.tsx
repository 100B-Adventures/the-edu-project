import type { ReactNode } from 'react';

import { cn } from '@/shared/lib';
import { CircleAlert } from 'lucide-react';

/** 입력 오류 글(시안 `.er`): 빨간 글과 채운 느낌표. 알림으로 읽힌다. */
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
      'font-field-error text-system-warning-text flex items-start gap-1.5 break-keep',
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
