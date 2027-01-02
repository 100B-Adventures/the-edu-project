import type { ComponentPropsWithRef } from 'react';

import { cn } from '@/shared/lib';
import { CircleAlert } from 'lucide-react';

/**
 * 입력 오류 글(시안 `.er`): 빨간 글과 채운 느낌표. 글이 없으면 아무것도 그리지 않는다.
 * `announce` 를 끄면 알림(role=alert)으로 읽지 않는다. 색은 부르는 쪽 class 가 바꾸지 못한다.
 */
export const ErrorText = ({
  className,
  children,
  announce = true,
  ...props
}: ComponentPropsWithRef<'p'> & { announce?: boolean }) => {
  if (children === undefined || children === null) return null;
  if (children === false || children === '') return null;
  return (
    <p
      role={announce ? 'alert' : undefined}
      {...props}
      className={cn(
        'font-field-error flex items-start gap-1.5 break-keep',
        className,
        'text-system-warning-text'
      )}
    >
      <CircleAlert
        aria-hidden
        className="fill-system-warning-text mt-px size-4.5 shrink-0 text-white"
      />
      <span>{children}</span>
    </p>
  );
};
